import { expect, test } from "bun:test";
import { throttle } from "./throttle";

test("serializes with gap, survives failures", async () => {
  const at: number[] = [];
  const fn = throttle(
    async (fail: boolean) => {
      at.push(performance.now());
      if (fail) throw new Error("x");
      return "ok";
    },
    50,
    0,
  );

  const results = await Promise.allSettled([fn(false), fn(true), fn(false)]);
  expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
  const [a = 0, b = 0, c = 0] = at;
  expect(b - a).toBeGreaterThanOrEqual(45);
  expect(c - b).toBeGreaterThanOrEqual(45);
});
