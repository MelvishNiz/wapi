import { expect, test } from "bun:test";
import { type GroupBotCommand, matchCommand } from "./group-bot.service";

const cmd = (trigger: string, groups: string[] = [], enabled = true) => ({ id: trigger, trigger, description: `${trigger} desc`, groups, enabled, exactMatch: true }) as GroupBotCommand;

test("group filter + builtin /help", () => {
  const cmds = [cmd("/a"), cmd("/b", ["x@g.us"]), cmd("/off", [], false)];
  expect(matchCommand(cmds, "/b", "x@g.us")?.trigger).toBe("/b");
  expect(matchCommand(cmds, "/b", "y@g.us")).toBeUndefined();
  expect(matchCommand(cmds, "/help", "y@g.us")?.response).toBe("*Available commands*\n\n• `/a` _/a desc_");
  expect(matchCommand(cmds, "/HELP", "x@g.us")?.response).toContain("• `/b` _/b desc_");
  expect(matchCommand([...cmds, cmd("/help")], "/help", "y@g.us")?.id).toBe("/help");
});
