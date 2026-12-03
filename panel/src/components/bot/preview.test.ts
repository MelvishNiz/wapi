import { expect, test } from "bun:test";
import { previewReply } from "./preview";

test("previewReply matches like the server and fills variables", () => {
  const named = { trigger: "/report {date}", exactMatch: true, response: "{date} for {group_name} ({param_1}) {missing}" };
  expect(previewReply(named, "/report 2026-12-01")).toEqual({ matches: true, reply: "2026-12-01 for Sales Team (2026-12-01) {missing}" });
  expect(previewReply(named, "/report").matches).toBe(false);
  expect(previewReply(named, "/report a b").matches).toBe(false);
  expect(previewReply({ ...named, exactMatch: false }, "/report a b").matches).toBe(true);

  const plain = { trigger: "/info", exactMatch: false, response: "[{param_text}]" };
  expect(previewReply(plain, "/INFO now please")).toEqual({ matches: true, reply: "[now please]" });
  expect(previewReply(plain, "/infox").matches).toBe(false);
  expect(previewReply({ ...plain, exactMatch: true }, "/info now").matches).toBe(false);
});
