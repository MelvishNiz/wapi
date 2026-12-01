import { Database } from "bun:sqlite";
import { existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import { dirname } from "node:path";

const DAY = 86_400_000;
const SESSION_TTL = 30 * DAY;

const sha256 = (value: string) => new Bun.CryptoHasher("sha256").update(value).digest("hex");
const randomToken = (bytes: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("base64url");

export type ApiKey = { id: string; name: string; prefix: string; expires_at: number | null; created_at: number; last_used_at: number | null };

export const openDb = (path: string) => {
  mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path, { create: true, strict: true });
  db.run("PRAGMA journal_mode = WAL");
  db.run("PRAGMA foreign_keys = ON"); // sessions cascade on user delete
  db.run(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL)`);
  db.run(`CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL)`);
  db.run(
    `CREATE TABLE IF NOT EXISTS api_keys (id TEXT PRIMARY KEY, name TEXT NOT NULL, key_hash TEXT UNIQUE NOT NULL, prefix TEXT NOT NULL, expires_at INTEGER, created_at INTEGER NOT NULL, last_used_at INTEGER)`,
  );
  db.run(`CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
  // Plaintext kept so admins can view keys again. Rows from before this column stay NULL until regenerated.
  if (!db.query("SELECT 1 FROM pragma_table_info('api_keys') WHERE name = 'key'").get()) db.run("ALTER TABLE api_keys ADD COLUMN key TEXT");

  const newKey = (custom?: string) => {
    const plain = custom || `wapi_${randomToken(24)}`;
    return { plain, hash: sha256(plain), prefix: plain.slice(0, 10) };
  };

  return {
    db,
    hasUser: () => !!db.query("SELECT 1 FROM users LIMIT 1").get(),
    // Only succeeds while no user exists (first-run setup)
    createFirstUser: async (username: string, password: string) => {
      const hash = await Bun.password.hash(password);
      const res = db.query("INSERT INTO users (username, password_hash) SELECT $u, $h WHERE NOT EXISTS (SELECT 1 FROM users)").run({ u: username, h: hash });
      return res.changes === 1;
    },
    verifyLogin: async (username: string, password: string) => {
      const row = db.query<{ id: number; password_hash: string }, { u: string }>("SELECT id, password_hash FROM users WHERE username = $u").get({ u: username });
      return row && (await Bun.password.verify(password, row.password_hash)) ? row.id : null;
    },
    listUsers: () => db.query<{ id: number; username: string }, []>("SELECT id, username FROM users ORDER BY id").all(),
    // null when the username is taken
    createUser: async (username: string, password: string) => {
      const hash = await Bun.password.hash(password);
      return (
        db.query<{ id: number }, { u: string; h: string }>("INSERT INTO users (username, password_hash) VALUES ($u, $h) ON CONFLICT(username) DO NOTHING RETURNING id").get({ u: username, h: hash })
          ?.id ?? null
      );
    },
    // Never deletes the last user, so the panel can't lock itself out
    deleteUser: (id: number) => db.query("DELETE FROM users WHERE id = $id AND (SELECT COUNT(*) FROM users) > 1").run({ id }).changes > 0,
    // Signs the user out everywhere
    setPassword: async (username: string, password: string) => {
      const hash = await Bun.password.hash(password);
      const row = db.query<{ id: number }, { u: string; h: string }>("UPDATE users SET password_hash = $h WHERE username = $u RETURNING id").get({ u: username, h: hash });
      if (row) db.query("DELETE FROM sessions WHERE user_id = $id").run({ id: row.id });
      return !!row;
    },

    createSession: (userId: number) => {
      const token = randomToken(32);
      db.query("DELETE FROM sessions WHERE expires_at < $now").run({ now: Date.now() });
      db.query("INSERT INTO sessions VALUES ($t, $u, $e)").run({ t: sha256(token), u: userId, e: Date.now() + SESSION_TTL });
      return token;
    },
    getSessionUser: (token: string) =>
      db
        .query<{ id: number; username: string }, { t: string; now: number }>("SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $t AND s.expires_at > $now")
        .get({ t: sha256(token), now: Date.now() }),
    deleteSession: (token: string) => db.query("DELETE FROM sessions WHERE token_hash = $t").run({ t: sha256(token) }),

    listKeys: () => db.query<ApiKey, []>("SELECT id, name, prefix, expires_at, created_at, last_used_at FROM api_keys ORDER BY created_at DESC").all(),
    // null = custom key already in use
    createKey: (name: string, expiresAt: number | null, custom?: string) => {
      const key = newKey(custom);
      if (db.query("SELECT 1 FROM api_keys WHERE key_hash = $h").get({ h: key.hash })) return null;
      const id = crypto.randomUUID();
      db.query("INSERT INTO api_keys (id, name, key_hash, prefix, key, expires_at, created_at) VALUES ($id, $n, $h, $p, $k, $e, $c)").run({
        id,
        n: name,
        h: key.hash,
        p: key.prefix,
        k: key.plain,
        e: expiresAt,
        c: Date.now(),
      });
      return { id, key: key.plain };
    },
    regenerateKey: (id: string) => {
      const key = newKey();
      const res = db.query("UPDATE api_keys SET key_hash = $h, prefix = $p, key = $k, last_used_at = NULL WHERE id = $id").run({ id, h: key.hash, p: key.prefix, k: key.plain });
      return res.changes ? key.plain : null;
    },
    // undefined = no such key, null = created before plaintext was stored
    getKey: (id: string) => db.query<{ key: string | null }, { id: string }>("SELECT key FROM api_keys WHERE id = $id").get({ id })?.key,
    deleteKey: (id: string) => db.query("DELETE FROM api_keys WHERE id = $id").run({ id }).changes > 0,
    verifyKey: (plain: string) => {
      const row = db
        .query<{ id: string }, { h: string; now: number }>("SELECT id FROM api_keys WHERE key_hash = $h AND (expires_at IS NULL OR expires_at > $now)")
        .get({ h: sha256(plain), now: Date.now() });
      if (row) db.query("UPDATE api_keys SET last_used_at = $now WHERE id = $id").run({ id: row.id, now: Date.now() });
      return !!row;
    },

    kvGet: <T>(key: string): T | undefined => {
      const row = db.query<{ value: string }, { k: string }>("SELECT value FROM kv WHERE key = $k").get({ k: key });
      return row ? (JSON.parse(row.value) as T) : undefined;
    },
    kvSet: (key: string, value: unknown) => db.query("INSERT INTO kv VALUES ($k, $v) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run({ k: key, v: JSON.stringify(value) }),
  };
};

export const store = openDb("./db/wapi.sqlite");

// One-time import of the legacy JSON store
const legacyPath = "./db/group-bot-commands.json";
if (existsSync(legacyPath) && store.kvGet("commands") === undefined) {
  const legacy = JSON.parse(readFileSync(legacyPath, "utf8"));
  if (Array.isArray(legacy.commands)) store.kvSet("commands", legacy.commands);
  if (legacy.settings) store.kvSet("settings", legacy.settings);
  renameSync(legacyPath, `${legacyPath}.migrated`);
}
