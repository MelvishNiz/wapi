import type { Database } from "bun:sqlite";
import { type AuthenticationCreds, BufferJSON, initAuthCreds, proto, type SignalDataSet, type SignalDataTypeMap } from "baileys";

const keyOf = (type: string, id: string) => `${type}:${id}`;

export const useSqliteAuthState = (db: Database, session: string) => {
  db.run("CREATE TABLE IF NOT EXISTS wa_auth_s (session TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (session, key))");
  // One-time move of the single-session table into session "default"
  if (db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'wa_auth'").get()) {
    db.transaction(() => {
      db.run("INSERT OR IGNORE INTO wa_auth_s SELECT 'default', key, value FROM wa_auth");
      db.run("DROP TABLE wa_auth");
    })();
  }
  const readQ = db.query<{ value: string }, { s: string; k: string }>("SELECT value FROM wa_auth_s WHERE session = $s AND key = $k");
  const writeQ = db.query("INSERT INTO wa_auth_s VALUES ($s, $k, $v) ON CONFLICT(session, key) DO UPDATE SET value = excluded.value");
  const delQ = db.query("DELETE FROM wa_auth_s WHERE session = $s AND key = $k");

  const read = (k: string) => {
    const row = readQ.get({ s: session, k });
    return row ? JSON.parse(row.value, BufferJSON.reviver) : null;
  };
  const write = (k: string, v: unknown) => writeQ.run({ s: session, k, v: JSON.stringify(v, BufferJSON.replacer) });

  const creds: AuthenticationCreds = read("creds") || initAuthCreds();
  const setTx = db.transaction((data: SignalDataSet) => {
    for (const type in data) {
      const entries = data[type as keyof SignalDataTypeMap] ?? {};
      for (const id in entries) {
        const value = entries[id];
        value ? write(keyOf(type, id), value) : delQ.run({ s: session, k: keyOf(type, id) });
      }
    }
  });

  return {
    state: {
      creds,
      keys: {
        get: async <T extends keyof SignalDataTypeMap>(type: T, ids: string[]) => {
          const out: { [id: string]: SignalDataTypeMap[T] } = {};
          for (const id of ids) {
            let value = read(keyOf(type, id));
            if (type === "app-state-sync-key" && value) value = proto.Message.AppStateSyncKeyData.fromObject(value);
            out[id] = value;
          }
          return out;
        },
        set: async (data: SignalDataSet) => setTx(data),
      },
    },
    saveCreds: async () => {
      write("creds", creds);
    },
    clearAll: () => db.query("DELETE FROM wa_auth_s WHERE session = $s").run({ s: session }),
  };
};
