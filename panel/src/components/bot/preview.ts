import type { GroupBotCommandPayload } from "./types";

// Stand-in group data so the preview reads like a real reply
export const SAMPLE_VARIABLES: Record<string, string> = {
  sender: "6281234567890@s.whatsapp.net",
  group_name: "Tim Sales",
  group_id: "120363025246125486@g.us",
  participant_count: "24",
  admin_count: "3",
  description: "Koordinasi harian tim sales",
  owner: "6281111111111@s.whatsapp.net",
  created_at: "1 Des 2026, 09.00",
  edit_mode: "Semua peserta",
  message_mode: "Semua peserta",
};

export const paramNames = (trigger: string) => Array.from(trigger.matchAll(/\{([a-z][a-z0-9_]*)\}/gi), (match) => match[1] as string);

// ponytail: mirrors commandMatches/renderResponse in services/group-bot.service.ts; move to a shared module if they drift
export function previewReply(form: Pick<GroupBotCommandPayload, "trigger" | "exactMatch" | "response">, text: string) {
  const trigger = form.trigger.toLowerCase();
  const name = trigger.split(/\s+/)[0] || "";
  const parts = text.trim().split(/\s+/);
  const args = parts.slice(1);
  const named = paramNames(form.trigger);
  const lower = text.toLowerCase();
  const namedMatch = named.length > 0 && parts[0]?.toLowerCase() === name && args.length >= named.length && (!form.exactMatch || args.length === named.length);
  const matches = namedMatch || (form.exactMatch ? lower === trigger : lower === trigger || lower.startsWith(`${trigger} `));

  const variables: Record<string, string> = { ...SAMPLE_VARIABLES, text, param_text: lower === name ? "" : text.slice(name.length).trim(), params: args.join(" ") };
  args.forEach((arg, index) => {
    variables[`param_${index + 1}`] = arg;
  });
  if (namedMatch) named.forEach((param, index) => (variables[param] = args[index] || ""));

  return { matches, reply: form.response.replace(/\{([a-z0-9_]+)\}/g, (_, key: string) => variables[key] ?? `{${key}}`) };
}
