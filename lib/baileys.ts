import NodeCache from "@cacheable/node-cache";
import type { Boom } from "@hapi/boom";
import makeWASocket, { type CacheStore, DisconnectReason, fetchLatestWaWebVersion, makeCacheableSignalKeyStore, proto, type WAConnectionState, type WAMessage } from "baileys";
import { GroupBotService } from "../services/group-bot.service";
import { useSqliteAuthState } from "./auth-state";
import { pickSession } from "./combo";
import { store } from "./db";
import { logger } from "./logger";
import { throttle } from "./throttle";

const msgRetryCounterCache = new NodeCache() as CacheStore;
// Shared across sessions: when several bots sit in one group, only the first one answers a command
const processedCommandCache = new NodeCache({ stdTTL: 300 }) as CacheStore;
const membershipCache = new NodeCache({ stdTTL: 300 });
const startedAt = Math.floor(Date.now() / 1000);

// ponytail: Baileys' bundled/GitHub version goes stale and WA rejects it (405); fetch live from web.whatsapp.com
// timeout: without it boot hangs forever when web.whatsapp.com is unreachable; falls back to bundled version
const { version, isLatest } = await fetchLatestWaWebVersion({ signal: AbortSignal.timeout(10_000) });
logger.info(`using WA v${version.join(".")}, isLatest: ${isLatest}`);

function getMessageTimestamp(message: WAMessage) {
  const timestamp = message.messageTimestamp;
  if (!timestamp) return 0;
  if (typeof timestamp === "number") return timestamp;
  return Number(timestamp);
}

function isNewMessage(message: WAMessage) {
  const timestamp = getMessageTimestamp(message);
  return !timestamp || timestamp >= startedAt - 30;
}

function hasProcessedCommand(message: WAMessage) {
  const cacheKey = `${message.key.remoteJid || ""}:${message.key.id || ""}`;
  if (!message.key.id) return false;
  if (processedCommandCache.get(cacheKey)) return true;

  processedCommandCache.set(cacheKey, true);
  return false;
}

export type SessionData = {
  connection: WAConnectionState | undefined;
  qr: string | undefined;
  pairingCode: string | undefined;
  pairingPhoneNumber: string | undefined;
  pairingRequestedAt: number | undefined;
  // Set while a freshly paired phone pushes its bootstrap history
  sync: "history" | undefined;
};
export type Session = { id: string; sock: ReturnType<typeof makeWASocket>; data: SessionData };

const sessions = new Map<string, Session>();

const startSession = (id: string) => {
  const { state, saveCreds, clearAll } = useSqliteAuthState(store.db, id);
  const data: SessionData = { connection: undefined, qr: undefined, pairingCode: undefined, pairingPhoneNumber: undefined, pairingRequestedAt: undefined, sync: undefined };
  const log = logger.child({ session: id });

  const sock = makeWASocket({
    version,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, log),
    },
    msgRetryCounterCache,
    logger: log,
    // Bootstrap + push names carry the initial LID<->PN mappings Baileys needs; skip bulk chat history
    shouldSyncHistoryMessage: ({ syncType }) => syncType === proto.HistorySync.HistorySyncType.INITIAL_BOOTSTRAP || syncType === proto.HistorySync.HistorySyncType.PUSH_NAME,
  });
  // Anti-ban: one send at a time per number, 1-2s apart. Covers API, panel and group bot.
  sock.sendMessage = throttle(sock.sendMessage.bind(sock), 1000, 1000);
  const session: Session = { id, sock, data };
  sessions.set(id, session);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;
    data.qr = qr;
    data.connection = connection;
    log.info(`Connection Status: ${connection}`);

    if (connection === "close") {
      data.pairingCode = undefined;
      data.pairingPhoneNumber = undefined;
      data.pairingRequestedAt = undefined;
      data.sync = undefined;
      // Replaced or deleted meanwhile: let it die
      if (sessions.get(id) !== session) return;
      if ((lastDisconnect?.error as Boom)?.output?.statusCode === DisconnectReason.loggedOut) {
        log.info("Connection closed. You are logged out.");
        clearAll();
      }
      // Reconnect (or show a fresh QR after logout)
      setTimeout(() => sessions.get(id) === session && startSession(id), 2000);
    } else if (connection === "open") {
      data.qr = undefined;
      data.pairingCode = undefined;
      data.pairingPhoneNumber = undefined;
      data.pairingRequestedAt = undefined;
      // Fresh pair: phone still pushes bootstrap history. ponytail: 30s fallback in case it never arrives
      if (!sock.authState.creds.processedHistoryMessages?.length) {
        data.sync = "history";
        setTimeout(() => (data.sync = undefined), 30_000);
      }
    } else if (!connection && qr) {
      log.info(`Auth Required scan qrcode`);
    }
  });

  sock.ev.on("creds.update", saveCreds);

  // Not buffered, so it arrives live once bootstrap history is in
  sock.ev.on("messaging-history.status", ({ syncType }) => {
    if (syncType === proto.HistorySync.HistorySyncType.INITIAL_BOOTSTRAP) data.sync = undefined;
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    for (const message of messages) {
      const groupJid = message.key.remoteJid;
      if (!groupJid?.endsWith("@g.us")) continue;
      if (type !== "notify" && !message.key.fromMe) continue;
      if (!isNewMessage(message)) continue;
      const text = GroupBotService.getMessageText(message);
      if (!text.startsWith("/")) continue;
      // Commands are per session: only a bot that has the command claims it
      const command = await GroupBotService.findCommand(id, text, groupJid);
      if (!command) continue;
      if (hasProcessedCommand(message)) continue;
      if (!(await GroupBotService.isSenderAllowed(id, message))) continue;

      try {
        const metadata = await sock.groupMetadata(groupJid);
        const reply = await GroupBotService.buildReply(command, message, groupJid, metadata);
        if (!reply?.text) continue;

        await sock.sendMessage(groupJid, { text: reply.text }, { quoted: message });
      } catch (err: any) {
        log.error({ err, groupJid }, "Failed to process group bot command");
      }
    }
  });

  return session;
};

for (const id of store.listWaSessions()) startSession(id);

export const getSession = (id: string) => sessions.get(id);
export const listSessions = () => store.listWaSessions().flatMap((id) => sessions.get(id) ?? []);
export const isReady = (s: Session) => !!s.sock.user;
export const stateOf = (s: Session) => (s.sock.user ? "READY" : s.data.qr || s.data.pairingCode ? "AUTH_REQUIRED" : "NOT_READY");
export const statusOf = (s: Session) => ({
  id: s.id,
  state: stateOf(s),
  user: { id: s.sock.user?.id || null, name: s.sock.user?.name || null, lid: s.sock.user?.lid || null },
  connection: s.data.connection || null,
});

export const addSession = (id: string) => {
  if (!store.addWaSession(id)) return null;
  return startSession(id);
};

export const deleteSession = async (s: Session) => {
  sessions.delete(s.id);
  if (s.sock.user) await s.sock.logout().catch(() => {});
  else s.sock.end(undefined);
  useSqliteAuthState(store.db, s.id).clearAll();
  store.kvDelete(`commands:${s.id}`);
  store.kvDelete(`settings:${s.id}`);
  store.deleteWaSession(s.id);
};

const isGroupMember = async (s: Session, groupJid: string) => {
  const key = `${s.id}:${groupJid}`;
  const cached = membershipCache.get(key) as boolean | undefined;
  if (cached !== undefined) return cached;
  const member = await s.sock
    .groupMetadata(groupJid)
    .then(() => true)
    .catch(() => false);
  membershipCache.set(key, member);
  return member;
};

// Online session of the combo for jid: last sender to jid first, else round robin. Groups: members only.
export const pickComboSession = async (comboId: string, jid: string) => {
  let online = store
    .comboSessions(comboId)
    .map((id) => sessions.get(id))
    .filter((s): s is Session => !!s && isReady(s));
  if (jid.endsWith("@g.us")) {
    const member = await Promise.all(online.map((s) => isGroupMember(s, jid)));
    online = online.filter((_, i) => member[i]);
  }
  const id = pickSession(
    comboId,
    online.map((s) => s.id),
    store.recentSenders(jid),
  );
  return id ? (sessions.get(id) ?? null) : null;
};

export const requestWhatsAppPairingCode = async (s: Session, phoneNumber: string) => {
  if (s.sock.authState.creds.registered || s.sock.user) {
    throw new Error("WhatsApp session is already connected");
  }

  const normalizedPhoneNumber = phoneNumber.replace(/\D/g, "");
  if (!normalizedPhoneNumber) throw new Error("Phone number is required");

  const pairingCode = await s.sock.requestPairingCode(normalizedPhoneNumber);
  s.data.pairingCode = pairingCode;
  s.data.pairingPhoneNumber = normalizedPhoneNumber;
  s.data.pairingRequestedAt = Date.now();

  return {
    pairingCode,
    phoneNumber: normalizedPhoneNumber,
  };
};
