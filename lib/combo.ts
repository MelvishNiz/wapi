const cursor = new Map<string, number>();

// Session that last sent to the target wins; otherwise round robin over online members.
// ponytail: cursor is in-memory, resets on restart; affinity (in DB) is what matters.
export const pickSession = (comboId: string, online: string[], recentSenders: string[]) => {
  if (!online.length) return null;
  const preferred = recentSenders.find((s) => online.includes(s));
  if (preferred) return preferred;
  const i = cursor.get(comboId) ?? 0;
  cursor.set(comboId, i + 1);
  return online[i % online.length] ?? null;
};
