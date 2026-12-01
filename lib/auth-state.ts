import type { Database } from "bun:sqlite";
import { type AuthenticationCreds, BufferJSON, initAuthCreds, proto, type SignalDataSet, type SignalDataTypeMap } from "baileys";

const keyOf = (type: string, id: string) => `${type}:${id}`;

export const useSqliteAuthState = (db: Database) => {
  db.run("CREATE TABLE IF NOT EXISTS wa_auth (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
  const readQ = db.query<{ value: string }, { k: string }>("SELECT value FROM wa_auth WHERE key = $k");
  const writeQ = db.query("INSERT INTO wa_auth VALUES ($k, $v) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
  const delQ = db.query("DELETE FROM wa_auth WHERE key = $k");

  const read = (k: string) => {
    const row = readQ.get({ k });
    return row ? JSON.parse(row.value, BufferJSON.reviver) : null;
  };
  const write = (k: string, v: unknown) => writeQ.run({ k, v: JSON.stringify(v, BufferJSON.replacer) });

  const creds: AuthenticationCreds = read("creds") || initAuthCreds();
  const setTx = db.transaction((data: SignalDataSet) => {
    for (const type in data) {
      const entries = data[type as keyof SignalDataTypeMap] ?? {};
      for (const id in entries) {
        const value = entries[id];
        value ? write(keyOf(type, id), value) : delQ.run({ k: keyOf(type, id) });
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
    clearAll: () => db.run("DELETE FROM wa_auth"),
  };
};
