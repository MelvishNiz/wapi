// import { file } from "bun";

import baileysPkg from "baileys/package.json";
import Elysia, { file, sse, status, t } from "elysia";
import { data, requestWhatsAppPairingCode, sock } from "../lib/baileys";
import { store } from "../lib/db";
import pkg from "../package.json";
import { SessionAuthPlugin } from "../plugins/session-auth";
import { GroupBotService } from "../services/group-bot.service";
import { Helper } from "../utils/helper";
import { credentials, password } from "./auth.controller";

const getState = () => {
  const user = sock.user || null;
  let state = "NOT_READY";
  if (!user && (data.qr || data.pairingCode)) state = "AUTH_REQUIRED";
  else if (user) state = "READY";
  return state as "READY" | "NOT_READY" | "AUTH_REQUIRED";
};
const getPairingStatus = () => ({
  code: data.pairingCode || "",
  phone_number: data.pairingPhoneNumber || "",
  requested_at: data.pairingRequestedAt || null,
});
const getPanelStatus = () => {
  const user = sock.user || null;
  return {
    state: getState(),
    user: {
      id: user?.id || null,
      name: user?.name || null,
      lid: user?.lid || null,
    },
    connection: data.connection || null,
    qr_code: data.qr || "",
    pairing: getPairingStatus(),
  };
};

export const PanelController = new Elysia()
  // Session cookie auth (see AuthController for login/setup)
  .use(SessionAuthPlugin())
  .get("/panel/api/status", () => getPanelStatus())
  .get("/panel/api/dashboard", async () => {
    const commands = await GroupBotService.listCommands();
    const keys = store.listKeys();
    const now = Date.now();
    return {
      uptime: Math.floor(process.uptime()),
      memory: process.memoryUsage().rss,
      versions: { wapi: pkg.version, baileys: baileysPkg.version, bun: Bun.version },
      commands: { total: commands.length, enabled: commands.filter((c) => c.enabled).length, webhook: commands.filter((c) => c.type === "webhook").length },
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
  .post(
    "/panel/api/pairing-code",
    async ({ body }) => {
      const state = getState();
      if (state === "READY") throw status(409, "WhatsApp session is already connected");

      const phoneNumber = body.phone_number.replace(/\D/g, "");
      const { isValid } = Helper.validatePhoneNumber(phoneNumber);
      if (!isValid) throw status(422, `Invalid phone number format ${body.phone_number}`);

      const pairing = await requestWhatsAppPairingCode(phoneNumber);
      return {
        message: "Pairing code generated",
        pairing_code: pairing.pairingCode,
        phone_number: pairing.phoneNumber,
      };
    },
    {
      body: t.Object({
        phone_number: t.String({ minLength: 8 }),
      }),
    },
  )
  .post("/panel/api/restart", () => {
    setTimeout(() => {
      process.exit();
    }, 1000);
    return { message: "Restart Success" };
  })
  .post("/panel/api/logout", async () => {
    await sock.logout();
    return { message: "Logout Success" };
  })
  .post(
    "/panel/api/send-message",
    async ({ body }) => {
      const state = getState();
      if (state !== "READY") throw status(500, "Not ready");
      const { isValid, international } = Helper.validatePhoneNumber(body.to);
      if (!isValid || !international) throw status(422, `Invalid phone number format ${body.to}`);

      await sock.sendMessage(Helper.toJid(body.to), { text: body.message });
      return { message: `Message sent to ${body.to}` };
    },
    {
      body: t.Object({
        to: t.String(),
        message: t.String(),
      }),
    },
  )
  .get("/panel/api/group-bot/commands", async () => ({ commands: await GroupBotService.listCommands() }))
  .get("/panel/api/group-bot/settings", async () => ({ settings: await GroupBotService.getSettings() }))
  .put(
    "/panel/api/group-bot/settings",
    async ({ body }) => {
      const settings = await GroupBotService.updateSettings(body);
      return { message: "Settings updated", settings };
    },
    {
      body: t.Object({
        adminWhitelist: t.Array(t.String()),
      }),
    },
  )
  .post(
    "/panel/api/group-bot/commands",
    async ({ body }) => {
      try {
        const command = await GroupBotService.createCommand(body);
        return { message: "Command created", command };
      } catch (err: any) {
        throw status(err?.message?.includes("Maximum") ? 409 : 422, err?.message || "Invalid command");
      }
    },
    {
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
      }),
    },
  )
  .put(
    "/panel/api/group-bot/commands/:id",
    async ({ params, body }) => {
      try {
        const command = await GroupBotService.updateCommand(params.id, body);
        return { message: "Command updated", command };
      } catch (err: any) {
        throw status(err?.message === "Command not found" ? 404 : 422, err?.message || "Invalid command");
      }
    },
    {
      params: t.Object({ id: t.String() }),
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
      }),
    },
  )
  .delete(
    "/panel/api/group-bot/commands/:id",
    async ({ params }) => {
      try {
        await GroupBotService.deleteCommand(params.id);
        return { message: "Command deleted" };
      } catch (err: any) {
        throw status(404, err?.message || "Command not found");
      }
    },
    {
      params: t.Object({ id: t.String() }),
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
      const created = store.createKey(body.name.trim(), body.expiresAt ?? null, body.key || undefined);
      if (!created) throw status(409, "That key is already in use");
      return created;
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1, maxLength: 64 }),
        expiresAt: t.Optional(t.Nullable(t.Number())),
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
  .get("/session", file("./dist/index.html"))
  .get("/chat-bot", file("./dist/index.html"))
  .get("/api-keys", file("./dist/index.html"))
  .get("/admins", file("./dist/index.html"));
