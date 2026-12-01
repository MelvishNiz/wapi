import { expect, test } from "bun:test";
import { confirmDialog, confirmState, settleConfirm } from "./confirm";

test("confirmDialog resolves with the user's choice; a newer prompt cancels the pending one", async () => {
  const first = confirmDialog({ title: "a" });
  const second = confirmDialog({ title: "b", danger: true });
  expect(await first).toBe(false);
  expect(confirmState.options.title).toBe("b");
  settleConfirm(true);
  expect(await second).toBe(true);
  expect(confirmState.open).toBe(false);
  settleConfirm(true); // no-op when nothing is open
});
