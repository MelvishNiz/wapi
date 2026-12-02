import { expect, test } from "bun:test";
import { pickSession } from "./combo";

test("affinity first, then round robin over online", () => {
  expect(pickSession("c", [], ["a"])).toBeNull();
  expect(pickSession("c", ["a", "b"], ["x", "b", "a"])).toBe("b");
  expect(["a", "b", "a", "b"].map(() => pickSession("rr", ["a", "b"], []))).toEqual(["a", "b", "a", "b"]);
  expect(pickSession("rr", ["a", "b"], ["offline"])).toBe("a");
});
