import Elysia, { status, t } from "elysia";
import { getSession, pickComboSession, statusOf } from "../lib/baileys";
import { store } from "../lib/db";
import { AccessTokenPlugin } from "../plugins/access-token";
import { Helper } from "../utils/helper";

const userSchema = t.Object({
  id: t.MaybeEmpty(t.String()),
  name: t.MaybeEmpty(t.String()),
  lid: t.MaybeEmpty(t.String()),
});

const send = async (comboId: string, jid: string, body: { message?: string; document?: File }) => {
  const session = await pickComboSession(comboId, jid);
  if (!session) throw status(503, jid.endsWith("@g.us") ? "No connected session of this combo is in that group" : "No connected session in this combo");

  if (body.message) await session.sock.sendMessage(jid, { text: body.message });
  if (body.document) {
    await session.sock.sendMessage(jid, {
      document: Buffer.from(await body.document.arrayBuffer()),
      mimetype: body.document.type || "application/octet-stream",
      fileName: body.document.name || "file",
    });
  }
  store.touchAffinity(session.id, jid);
  return session;
};

export const ApiController = new Elysia({ prefix: "/api" })
  // Access Token Plugins
  .use(AccessTokenPlugin())

  // Get Status: each session of the key's combo; ready when any session can send
  .get(
    "/status",
    async ({ comboId }) => {
      const sessions = store.comboSessions(comboId).flatMap((id) => {
        const s = getSession(id);
        return s ? [statusOf(s)] : [];
      });
      const connected = sessions.filter((s) => s.state === "READY").length;
      return {
        ready: connected > 0,
        connected,
        total: sessions.length,
        sessions,
      };
    },
    {
      detail: { description: "Status of each WhatsApp session behind the key. `ready` is true when at least one session can send.", security: [{ ACCESS_TOKEN: [] }] },
      response: {
        200: t.Object({
          ready: t.Boolean(),
          connected: t.Number(),
          total: t.Number(),
          sessions: t.Array(
            t.Object({
              id: t.String(),
              state: t.String({ description: "READY | AUTH_REQUIRED | NOT_READY" }),
              user: userSchema,
              connection: t.MaybeEmpty(t.String()),
            }),
          ),
        }),
      },
    },
  )
  // Send Message
  .post(
    "/send-message",
    async ({ body, comboId }) => {
      const { isValid, international } = Helper.validatePhoneNumber(body.to);
      if (!isValid || !international) throw status(422, `Invalid phone number format ${body.to}`);

      const session = await send(comboId, Helper.toJid(body.to), body);
      return {
        message: `Message sent to ${body.to}`,
        session_id: session.id,
      };
    },
    {
      detail: { description: "Send text message", security: [{ ACCESS_TOKEN: [] }] },
      body: t.Union([
        t.Object({
          to: t.String(),
          message: t.String(),
          document: t.Optional(t.File()),
        }),
        t.Object({
          to: t.String(),
          message: t.Optional(t.String()),
          document: t.File(),
        }),
      ]),
      response: {
        200: t.Object({
          message: t.String(),
          session_id: t.String(),
        }),
      },
    },
  )
  // Send Group Message
  .post(
    "/send-group-message",
    async ({ body, comboId }) => {
      if (!Helper.validateGroupJid(body.group_id)) throw status(422, `Invalid group id format ${body.group_id}`);

      const groupJid = Helper.toGroupJid(body.group_id);
      const session = await send(comboId, groupJid, body);
      return {
        message: `Message sent to group ${groupJid}`,
        session_id: session.id,
      };
    },
    {
      detail: { description: "Send text message to WhatsApp group", security: [{ ACCESS_TOKEN: [] }] },
      body: t.Union([
        t.Object({
          group_id: t.String(),
          message: t.String(),
          document: t.Optional(t.File()),
        }),
        t.Object({
          group_id: t.String(),
          message: t.Optional(t.String()),
          document: t.File(),
        }),
      ]),
      response: {
        200: t.Object({
          message: t.String(),
          session_id: t.String(),
        }),
      },
    },
  );
