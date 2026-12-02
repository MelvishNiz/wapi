import { Database } from "bun:sqlite";
import { existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import { dirname } from "node:path";

const DAY = 86_400_000;
const SESSION_TTL = 30 * DAY;

const sha256 = (value: string) => new Bun.CryptoHasher("sha256").update(value).digest("hex");
const randomToken = (bytes: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("base64url");

export type ApiKey = { id: string; name: string; prefix: string; expires_at: number | null; created_at: number; last_used_at: number | null; combo_id: string | null };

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

  // Multi-session + combos. First run seeds session/combo "default" and binds existing keys to it.
  const fresh = !db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'wa_sessions'").get();
  db.run(`CREATE TABLE IF NOT EXISTS wa_sessions (id TEXT PRIMARY KEY, created_at INTEGER NOT NULL)`);
  // Display label; id stays immutable (auth state, combos, URLs key on it)
  if (!db.query("SELECT 1 FROM pragma_table_info('wa_sessions') WHERE name = 'name'").get()) db.run("ALTER TABLE wa_sessions ADD COLUMN name TEXT");
  db.run(`CREATE TABLE IF NOT EXISTS combos (id TEXT PRIMARY KEY, name TEXT NOT NULL)`);
  db.run(
    `CREATE TABLE IF NOT EXISTS combo_sessions (combo_id TEXT NOT NULL REFERENCES combos(id) ON DELETE CASCADE, session_id TEXT NOT NULL REFERENCES wa_sessions(id) ON DELETE CASCADE, PRIMARY KEY (combo_id, session_id))`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS contact_affinity (session_id TEXT NOT NULL REFERENCES wa_sessions(id) ON DELETE CASCADE, jid TEXT NOT NULL, last_at INTEGER NOT NULL, PRIMARY KEY (session_id, jid))`,
  );
  if (!db.query("SELECT 1 FROM pragma_table_info('api_keys') WHERE name = 'combo_id'").get()) db.run("ALTER TABLE api_keys ADD COLUMN combo_id TEXT REFERENCES combos(id)");
  if (fresh) {
    db.transaction(() => {
      db.run("INSERT INTO wa_sessions (id, created_at) VALUES ('default', unixepoch() * 1000)");
      db.run("INSERT INTO combos VALUES ('default', 'Default')");
      db.run("INSERT INTO combo_sessions VALUES ('default', 'default')");
      db.run("UPDATE api_keys SET combo_id = 'default' WHERE combo_id IS NULL");
    })();
  }
  // Chat bot config became per session: legacy global keys belong to "default"
  db.run("UPDATE OR IGNORE kv SET key = key || ':default' WHERE key IN ('commands', 'settings')");
  const setComboSessions = db.transaction((id: string, sessions: string[]) => {
    db.query("DELETE FROM combo_sessions WHERE combo_id = $id").run({ id });
    for (const s of sessions) db.query("INSERT OR IGNORE INTO combo_sessions SELECT $id, id FROM wa_sessions WHERE id = $s").run({ id, s });
  });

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

    listKeys: () => db.query<ApiKey, []>("SELECT id, name, prefix, expires_at, created_at, last_used_at, combo_id FROM api_keys ORDER BY created_at DESC").all(),
    // null = custom key already in use
    createKey: (name: string, expiresAt: number | null, comboId: string, custom?: string) => {
      const key = newKey(custom);
      if (db.query("SELECT 1 FROM api_keys WHERE key_hash = $h").get({ h: key.hash })) return null;
      const id = crypto.randomUUID();
      db.query("INSERT INTO api_keys (id, name, key_hash, prefix, key, expires_at, created_at, combo_id) VALUES ($id, $n, $h, $p, $k, $e, $c, $combo)").run({
        id,
        n: name,
        h: key.hash,
        p: key.prefix,
        k: key.plain,
        e: expiresAt,
        c: Date.now(),
        combo: comboId,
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
    updateKey: (id: string, name: string, comboId: string, expiresAt: number | null) =>
      db.query("UPDATE api_keys SET name = $n, combo_id = $c, expires_at = $e WHERE id = $id").run({ id, n: name, c: comboId, e: expiresAt }).changes > 0,
    deleteKey: (id: string) => db.query("DELETE FROM api_keys WHERE id = $id").run({ id }).changes > 0,
    // combo id of a valid key, null otherwise (keys without combo are rejected)
    verifyKey: (plain: string) => {
      const row = db
        .query<{ id: string; combo_id: string | null }, { h: string; now: number }>("SELECT id, combo_id FROM api_keys WHERE key_hash = $h AND (expires_at IS NULL OR expires_at > $now)")
        .get({ h: sha256(plain), now: Date.now() });
      if (row) db.query("UPDATE api_keys SET last_used_at = $now WHERE id = $id").run({ id: row.id, now: Date.now() });
      return row?.combo_id ?? null;
    },

    listWaSessions: () =>
      db
        .query<{ id: string }, []>("SELECT id FROM wa_sessions ORDER BY created_at")
        .all()
        .map((r) => r.id),
    addWaSession: (id: string) => db.query("INSERT INTO wa_sessions (id, created_at) VALUES ($id, $now) ON CONFLICT DO NOTHING").run({ id, now: Date.now() }).changes > 0,
    waSessionName: (id: string) => db.query<{ name: string | null }, [string]>("SELECT name FROM wa_sessions WHERE id = ?").get(id)?.name ?? null,
    renameWaSession: (id: string, name: string | null) => db.query("UPDATE wa_sessions SET name = $name WHERE id = $id").run({ id, name }).changes > 0,
    deleteWaSession: (id: string) => db.query("DELETE FROM wa_sessions WHERE id = $id").run({ id }).changes > 0,

    listCombos: () =>
      db
        .query<{ id: string; name: string; sessions: string }, []>(
          "SELECT c.id, c.name, COALESCE(json_group_array(cs.session_id) FILTER (WHERE cs.session_id IS NOT NULL), '[]') AS sessions FROM combos c LEFT JOIN combo_sessions cs ON cs.combo_id = c.id GROUP BY c.id ORDER BY c.name",
        )
        .all()
        .map((c) => ({ ...c, sessions: JSON.parse(c.sessions) as string[] })),
    createCombo: (name: string, sessions: string[]) => {
      const id = crypto.randomUUID();
      db.query("INSERT INTO combos VALUES ($id, $n)").run({ id, n: name });
      setComboSessions(id, sessions);
      return id;
    },
    updateCombo: (id: string, name: string, sessions: string[]) => {
      if (!db.query("UPDATE combos SET name = $n WHERE id = $id").run({ id, n: name }).changes) return false;
      setComboSessions(id, sessions);
      return true;
    },
    // null = still used by an API key
    deleteCombo: (id: string) => {
      if (db.query("SELECT 1 FROM api_keys WHERE combo_id = $id").get({ id })) return null;
      return db.query("DELETE FROM combos WHERE id = $id").run({ id }).changes > 0;
    },
    comboSessions: (comboId: string) =>
      db
        .query<{ session_id: string }, { id: string }>("SELECT session_id FROM combo_sessions WHERE combo_id = $id")
        .all({ id: comboId })
        .map((r) => r.session_id),

    // Sessions that sent to jid via API, most recent first
    recentSenders: (jid: string) =>
      db
        .query<{ session_id: string }, { j: string }>("SELECT session_id FROM contact_affinity WHERE jid = $j ORDER BY last_at DESC")
        .all({ j: jid })
        .map((r) => r.session_id),
    touchAffinity: (sessionId: string, jid: string) =>
      db.query("INSERT INTO contact_affinity VALUES ($s, $j, $now) ON CONFLICT(session_id, jid) DO UPDATE SET last_at = excluded.last_at").run({ s: sessionId, j: jid, now: Date.now() }),

    kvGet: <T>(key: string): T | undefined => {
      const row = db.query<{ value: string }, { k: string }>("SELECT value FROM kv WHERE key = $k").get({ k: key });
      return row ? (JSON.parse(row.value) as T) : undefined;
    },
    kvDelete: (key: string) => db.query("DELETE FROM kv WHERE key = $k").run({ k: key }),
    kvSet: (key: string, value: unknown) => db.query("INSERT INTO kv VALUES ($k, $v) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run({ k: key, v: JSON.stringify(value) }),
  };
};

export const store = openDb("./db/wapi.sqlite");

// One-time import of the legacy JSON store
const legacyPath = "./db/group-bot-commands.json";
if (existsSync(legacyPath) && store.kvGet("commands:default") === undefined) {
  const legacy = JSON.parse(readFileSync(legacyPath, "utf8"));
  if (Array.isArray(legacy.commands)) store.kvSet("commands:default", legacy.commands);
  if (legacy.settings) store.kvSet("settings:default", legacy.settings);
  renameSync(legacyPath, `${legacyPath}.migrated`);
}
