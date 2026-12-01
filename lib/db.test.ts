import { expect, test } from "bun:test";
import { openDb } from "./db";

test("auth + api keys", async () => {
  const s = openDb(`/tmp/wapi-test-${crypto.randomUUID()}/t.sqlite`);
  expect(s.hasUser()).toBe(false);
  expect(await s.createFirstUser("admin", "password1")).toBe(true);
  expect(await s.createFirstUser("evil", "password2")).toBe(false);
  expect(await s.verifyLogin("admin", "wrong")).toBeNull();
  const uid = (await s.verifyLogin("admin", "password1"))!;
  const token = s.createSession(uid);
  expect(s.getSessionUser(token)?.username).toBe("admin");
  s.deleteSession(token);
  expect(s.getSessionUser(token)).toBeNull();

  const { id, key } = s.createKey("svc", null)!;
  expect(s.verifyKey(key)).toBe(true);
  expect(s.verifyKey(`${key}x`)).toBe(false);
  const fresh = s.regenerateKey(id)!;
  expect(s.verifyKey(key)).toBe(false);
  expect(s.verifyKey(fresh)).toBe(true);
  expect(s.getKey(id)).toBe(fresh);
  expect(s.getKey("nope")).toBeUndefined();
  expect(s.listKeys()[0]!.last_used_at).not.toBeNull();
  expect(s.verifyKey(s.createKey("old", Date.now() - 1)!.key)).toBe(false);
  expect(s.createKey("mine", null, "my-custom-key-1234")!.key).toBe("my-custom-key-1234");
  expect(s.verifyKey("my-custom-key-1234")).toBe(true);
  expect(s.createKey("dup", null, "my-custom-key-1234")).toBeNull();
  expect(s.deleteKey(id)).toBe(true);
  expect(s.verifyKey(fresh)).toBe(false);
});

test("users", async () => {
  const s = openDb(`/tmp/wapi-test-${crypto.randomUUID()}/t.sqlite`);
  const a = (await s.createUser("admin", "password1"))!;
  expect(await s.createUser("admin", "password2")).toBeNull();
  const b = (await s.createUser("ops", "password2"))!;
  expect(s.listUsers().map((u) => u.username)).toEqual(["admin", "ops"]);

  const token = s.createSession(b);
  expect(await s.setPassword("ops", "newpass12")).toBe(true);
  expect(await s.setPassword("ghost", "newpass12")).toBe(false);
  expect(s.getSessionUser(token)).toBeNull();
  expect(await s.verifyLogin("ops", "newpass12")).toBe(b);

  const t2 = s.createSession(b);
  expect(s.deleteUser(b)).toBe(true);
  expect(s.getSessionUser(t2)).toBeNull();
  expect(s.deleteUser(a)).toBe(false); // last user
});
