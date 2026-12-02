export type LogLevel = "error" | "info" | "success" | "default";
export type ToastType = "success" | "error" | "info" | "warning";
export type LogEntry = { id: number; time: Date; level: LogLevel; message: string };

// One WhatsApp session as pushed by /panel/sse
export type WaSession = {
  id: string;
  name: string | null;
  qr_code: string;
  user: { id: string | null; name: string | null; lid: string | null };
  connection: string | null;
  state: "READY" | "NOT_READY" | "AUTH_REQUIRED";
  sync: "history" | null;
  pairing: { code: string; phone_number: string; requested_at: number | null };
};

export type Tone = "ok" | "warn" | "danger";
export type SessionStatus = { tone: Tone; label: string; title: string; detail: string; icon: string; spin?: boolean };
