import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { useSqliteAuthState } from "./auth-state";

test("sqlite auth state: round-trip, delete, clear", async () => {
  const db = new Database(":memory:");
  const a = useSqliteAuthState(db, "s1");
  await a.state.keys.set({ "sender-key": { "g@g.us::x": Buffer.from([9]) } });
  await a.saveCreds();

  const b = useSqliteAuthState(db, "s1");
  expect(b.state.creds.registrationId).toBe(a.state.creds.registrationId);
  expect(Buffer.from(b.state.creds.noiseKey.private)).toEqual(Buffer.from(a.state.creds.noiseKey.private));
  expect((await b.state.keys.get("sender-key", ["g@g.us::x"]))["g@g.us::x"]).toEqual(Buffer.from([9]));

  await b.state.keys.set({ "sender-key": { "g@g.us::x": null } });
  expect((await b.state.keys.get("sender-key", ["g@g.us::x"]))["g@g.us::x"]).toBeNull();

  b.clearAll();
  expect(useSqliteAuthState(db, "s1").state.creds.registrationId).not.toBe(a.state.creds.registrationId);
});
