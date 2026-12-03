// import { file } from "bun";

import baileysPkg from "baileys/package.json";
import Elysia, { file, sse, status, t } from "elysia";
import { addSession, deleteSession, getSession, listSessions, requestWhatsAppPairingCode, type Session, statusOf } from "../lib/baileys";
import { store } from "../lib/db";
import pkg from "../package.json";
import { SessionAuthPlugin } from "../plugins/session-auth";
import { GroupBotService } from "../services/group-bot.service";
import { Helper } from "../utils/helper";
import { credentials, password } from "./auth.controller";

const panelStatusOf = (s: Session) => ({
  name: store.waSessionName(s.id),
  ...statusOf(s),
  qr_code: s.data.qr || "",
  sync: (s.sock.user && s.data.sync) || null,
  pairing: { code: s.data.pairingCode || "", phone_number: s.data.pairingPhoneNumber || "", requested_at: s.data.pairingRequestedAt || null },
});
const getPanelStatus = () => ({ sessions: listSessions().map(panelStatusOf) });
const sessionOr404 = (id: string) => {
  const s = getSession(id);
  if (!s) throw status(404, "Session not found");
  return s;
};
const sid = t.Object({ sid: t.String() });
const comboBody = t.Object({ name: t.String({ minLength: 1, maxLength: 64 }), sessions: t.Array(t.String()) });

export const PanelController = new Elysia()
  // Session cookie auth (see AuthController for login/setup)
  .use(SessionAuthPlugin())
  .get("/panel/api/status", () => getPanelStatus())
  .get("/panel/api/dashboard", () => {
    const combos = store.listCombos();
    const keys = store.listKeys();
    const now = Date.now();
    return {
      uptime: Math.floor(process.uptime()),
      memory: process.memoryUsage().rss,
      versions: { wapi: pkg.version, baileys: baileysPkg.version, bun: Bun.version },
      // Offline combo = API keys bound to it get 503
      combos: { total: combos.length, offline: combos.filter((c) => !c.sessions.some((id) => getSession(id)?.sock.user)).length },
      keys: {
        total: keys.length,
        expired: keys.filter((k) => k.expires_at && k.expires_at < now).length,
        recent: keys
          .filter((k) => k.last_used_at)
          .sort((a, b) => (b.last_used_at ?? 0) - (a.last_used_at ?? 0))
          .slice(0, 5)
          .map((k) => ({ name: k.name, last_used_at: k.last_used_at })),
      },
      admins: store.listUsers().length,
    };
  })
  .get("/panel/sse", async function* () {
    while (true) {
      yield sse({ event: "message", data: getPanelStatus() });
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  })
  // WhatsApp sessions (one per phone number)
  .post(
    "/panel/api/sessions",
    ({ body }) => {
      if (!addSession(body.id)) throw status(409, "Session id already exists");
      return { message: `Session ${body.id} created` };
    },
    { body: t.Object({ id: t.String({ minLength: 1, maxLength: 32, pattern: "^[a-zA-Z0-9_-]+$" }) }) },
  )
  .delete(
    "/panel/api/sessions/:sid",
    async ({ params }) => {
      await deleteSession(sessionOr404(params.sid));
      return { message: `Session ${params.sid} deleted` };
    },
    { params: sid },
  )
  .post(
    "/panel/api/sessions/:sid/pairing-code",
    async ({ params, body }) => {
      const s = sessionOr404(params.sid);
      if (s.sock.user) throw status(409, "WhatsApp session is already connected");

      const phoneNumber = body.phone_number.replace(/\D/g, "");
      const { isValid } = Helper.validatePhoneNumber(phoneNumber);
      if (!isValid) throw status(422, `Invalid phone number format ${body.phone_number}`);

      const pairing = await requestWhatsAppPairingCode(s, phoneNumber);
      return {
        message: "Pairing code generated",
        pairing_code: pairing.pairingCode,
        phone_number: pairing.phoneNumber,
      };
    },
    {
      params: sid,
      body: t.Object({
        phone_number: t.String({ minLength: 8 }),
      }),
    },
  )
  .patch(
    "/panel/api/sessions/:sid",
    ({ params, body }) => {
      store.renameWaSession(sessionOr404(params.sid).id, body.name.trim() || null);
      return { message: "Session renamed" };
    },
    { params: sid, body: t.Object({ name: t.String({ maxLength: 64 }) }) },
  )
  .post(
    "/panel/api/sessions/:sid/logout",
    async ({ params }) => {
      await sessionOr404(params.sid).sock.logout();
      return { message: "Logout Success" };
    },
    { params: sid },
  )
  .post(
    "/panel/api/sessions/:sid/send-message",
    async ({ params, body }) => {
      const s = sessionOr404(params.sid);
      if (!s.sock.user) throw status(500, "Not ready");
      const { isValid, international } = Helper.validatePhoneNumber(body.to);
      if (!isValid || !international) throw status(422, `Invalid phone number format ${body.to}`);

      await s.sock.sendMessage(Helper.toJid(body.to), { text: body.message });
      return { message: `Message sent to ${body.to}` };
    },
    {
      params: sid,
      body: t.Object({
        to: t.String(),
        message: t.String(),
      }),
    },
  )
  // Combos: group of sessions an API key sends through
  .get("/panel/api/combos", () => ({ combos: store.listCombos() }))
  .post("/panel/api/combos", ({ body }) => ({ id: store.createCombo(body.name.trim(), body.sessions), message: "Combo created" }), { body: comboBody })
  .put(
    "/panel/api/combos/:id",
    ({ params, body }) => {
      if (!store.updateCombo(params.id, body.name.trim(), body.sessions)) throw status(404, "Combo not found");
      return { message: "Combo updated" };
    },
    { params: t.Object({ id: t.String() }), body: comboBody },
  )
  .delete(
    "/panel/api/combos/:id",
    ({ params }) => {
      const res = store.deleteCombo(params.id);
      if (res === null) throw status(409, "Combo is still used by an API key");
      if (!res) throw status(404, "Combo not found");
      return { message: "Combo deleted" };
    },
    { params: t.Object({ id: t.String() }) },
  )
  .get("/panel/api/sessions/:sid/group-bot/commands", async ({ params }) => ({ commands: await GroupBotService.listCommands(sessionOr404(params.sid).id) }), { params: sid })
  .get(
    "/panel/api/sessions/:sid/groups",
    async ({ params }) => {
      const s = sessionOr404(params.sid);
      if (!s.sock.user) throw status(409, "Session is not connected");
      const groups = Object.values(await s.sock.groupFetchAllParticipating()).map((g) => ({ id: g.id, name: g.subject || g.id }));
      return { groups: groups.sort((a, b) => a.name.localeCompare(b.name)) };
    },
    { params: sid },
  )
  .get("/panel/api/sessions/:sid/group-bot/settings", async ({ params }) => ({ settings: await GroupBotService.getSettings(sessionOr404(params.sid).id) }), { params: sid })
  .put(
    "/panel/api/sessions/:sid/group-bot/settings",
    async ({ params, body }) => {
      const settings = await GroupBotService.updateSettings(sessionOr404(params.sid).id, body);
      return { message: "Settings updated", settings };
    },
    {
      params: sid,
      body: t.Object({
        adminWhitelist: t.Array(t.String()),
      }),
    },
  )
  .post(
    "/panel/api/sessions/:sid/group-bot/commands",
    async ({ params, body }) => {
      sessionOr404(params.sid);
      try {
        const command = await GroupBotService.createCommand(params.sid, body);
        return { message: "Command created", command };
      } catch (err: any) {
        throw status(err?.message?.includes("Maximum") ? 409 : 422, err?.message || "Invalid command");
      }
    },
    {
      params: sid,
      body: t.Object({
        trigger: t.String({ minLength: 1, maxLength: 64 }),
        type: t.Optional(t.Union([t.Literal("text"), t.Literal("webhook")])),
        response: t.Optional(t.String({ maxLength: 4000 })),
        description: t.Optional(t.String({ maxLength: 160 })),
        webhookUrl: t.Optional(t.String()),
        webhookMethod: t.Optional(t.Union([t.Literal("GET"), t.Literal("POST")])),
        webhookBody: t.Optional(t.String({ maxLength: 8000 })),
        webhookQuery: t.Optional(t.Array(t.Object({ key: t.String(), value: t.String(), enabled: t.Boolean() }))),
        webhookReply: t.Optional(t.Boolean()),
        enabled: t.Optional(t.Boolean()),
        exactMatch: t.Optional(t.Boolean()),
        groups: t.Optional(t.Array(t.String())),
      }),
    },
  )
  .put(
    "/panel/api/sessions/:sid/group-bot/commands/:id",
    async ({ params, body }) => {
      try {
        const command = await GroupBotService.updateCommand(sessionOr404(params.sid).id, params.id, body);
        return { message: "Command updated", command };
      } catch (err: any) {
        throw status(err?.message === "Command not found" ? 404 : 422, err?.message || "Invalid command");
      }
    },
    {
      params: t.Object({ sid: t.String(), id: t.String() }),
      body: t.Object({
        trigger: t.String({ minLength: 1, maxLength: 64 }),
        type: t.Optional(t.Union([t.Literal("text"), t.Literal("webhook")])),
        response: t.Optional(t.String({ maxLength: 4000 })),
        description: t.Optional(t.String({ maxLength: 160 })),
        webhookUrl: t.Optional(t.String()),
        webhookMethod: t.Optional(t.Union([t.Literal("GET"), t.Literal("POST")])),
        webhookBody: t.Optional(t.String({ maxLength: 8000 })),
        webhookQuery: t.Optional(t.Array(t.Object({ key: t.String(), value: t.String(), enabled: t.Boolean() }))),
        webhookReply: t.Optional(t.Boolean()),
        enabled: t.Optional(t.Boolean()),
        exactMatch: t.Optional(t.Boolean()),
        groups: t.Optional(t.Array(t.String())),
      }),
    },
  )
  .delete(
    "/panel/api/sessions/:sid/group-bot/commands/:id",
    async ({ params }) => {
      try {
        await GroupBotService.deleteCommand(sessionOr404(params.sid).id, params.id);
        return { message: "Command deleted" };
      } catch (err: any) {
        throw status(404, err?.message || "Command not found");
      }
    },
    {
      params: t.Object({ sid: t.String(), id: t.String() }),
    },
  )
  // API keys for the public /api routes. Verified by hash; plaintext also stored so admins can view it.
  .get("/panel/api/api-keys", () => ({ keys: store.listKeys() }))
  .get(
    "/panel/api/api-keys/:id/key",
    ({ params }) => {
      const key = store.getKey(params.id);
      if (key === undefined) throw status(404, "API key not found");
      return { key };
    },
    { params: t.Object({ id: t.String() }) },
  )
  .post(
    "/panel/api/api-keys",
    ({ body }) => {
      if (!store.listCombos().some((c) => c.id === body.comboId)) throw status(422, "Combo not found");
      const created = store.createKey(body.name.trim(), body.expiresAt ?? null, body.comboId, body.key || undefined);
      if (!created) throw status(409, "That key is already in use");
      return created;
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1, maxLength: 64 }),
        expiresAt: t.Optional(t.Nullable(t.Number())),
        comboId: t.String({ minLength: 1 }),
        // Custom key: 16+ chars so it can't be guessed easily; printable, no spaces (sent in a header)
        key: t.Optional(t.Union([t.Literal(""), t.String({ minLength: 16, maxLength: 128, pattern: "^[\\x21-\\x7E]+$" })])),
      }),
    },
  )
  .post(
    "/panel/api/api-keys/:id/regenerate",
    ({ params }) => {
      const key = store.regenerateKey(params.id);
      if (!key) throw status(404, "API key not found");
      return { id: params.id, key };
    },
    { params: t.Object({ id: t.String() }) },
  )
  .put(
    "/panel/api/api-keys/:id",
    ({ params, body }) => {
      if (!store.listCombos().some((c) => c.id === body.comboId)) throw status(422, "Combo not found");
      if (!store.updateKey(params.id, body.name.trim(), body.comboId, body.expiresAt)) throw status(404, "API key not found");
      return { message: "API key updated" };
    },
    {
      params: t.Object({ id: t.String() }),
      body: t.Object({ name: t.String({ minLength: 1, maxLength: 64 }), comboId: t.String({ minLength: 1 }), expiresAt: t.Nullable(t.Number()) }),
    },
  )
  .delete(
    "/panel/api/api-keys/:id",
    ({ params }) => {
      if (!store.deleteKey(params.id)) throw status(404, "API key not found");
      return { message: "API key deleted" };
    },
    { params: t.Object({ id: t.String() }) },
  )
  // Panel admins. All admins are equal; the last one can't be deleted.
  .get("/panel/api/users", ({ user }) => ({ users: store.listUsers(), me: user.id }))
  .post(
    "/panel/api/users",
    async ({ body }) => {
      const id = await store.createUser(body.username.trim(), body.password);
      if (!id) throw status(409, "Username already taken");
      return { id, message: "User created" };
    },
    { body: credentials },
  )
  .put(
    "/panel/api/users/:username/password",
    async ({ params, body }) => {
      if (!(await store.setPassword(params.username, body.password))) throw status(404, "User not found");
      return { message: "Password updated" };
    },
    { params: t.Object({ username: t.String() }), body: t.Object({ password }) },
  )
  .delete(
    "/panel/api/users/:id",
    ({ params, user }) => {
      if (params.id === user.id) throw status(400, "You can't delete yourself");
      if (!store.deleteUser(params.id)) throw status(404, "User not found");
      return { message: "User deleted" };
    },
    { params: t.Object({ id: t.Number() }) },
  )
  // Panel pages
  .get("/", file("./dist/index.html"))
  .get("/sessions", file("./dist/index.html"))
  .get("/sessions/*", file("./dist/index.html"))
  .get("/combos", file("./dist/index.html"))
  .get("/combos/*", file("./dist/index.html"))
  .get("/api-keys", file("./dist/index.html"))
  .get("/api-keys/*", file("./dist/index.html"))
  .get("/admins", file("./dist/index.html"))
  .get("/admins/*", file("./dist/index.html"));
