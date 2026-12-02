import { ref } from "vue";
import { addLog, errorMessage, showToast } from "./state";
import type { SessionStatus, WaSession } from "./types";

export const phoneOf = (s: WaSession) => s.user?.id?.split(":")[0]?.split("@")[0] || "";

export const sessionStatus = (s: WaSession | undefined, online: boolean): SessionStatus => {
  if (!online)
    return { tone: "danger", label: "Offline", icon: "icon-[material-symbols--cloud-off-rounded]", title: "Can't reach the server", detail: "The panel lost its connection to the server. Retrying automatically." };
  if (s?.state === "READY" && s.sync) {
    return { tone: "warn", label: "Syncing", icon: "icon-[material-symbols--sync-rounded]", spin: true, title: "Syncing with your phone", detail: "Receiving chats and contacts from your phone. Messages can already be sent." };
  }
  if (s?.state === "READY") {
    return { tone: "ok", label: "Connected", icon: "icon-[material-symbols--check-circle-rounded]", title: "WhatsApp is connected", detail: `Sending and receiving as +${phoneOf(s)}.` };
  }
  if (s?.state === "AUTH_REQUIRED")
    return { tone: "warn", label: "Not linked", icon: "icon-[material-symbols--qr-code-scanner-rounded]", title: "Link a WhatsApp device", detail: "Scan the QR code or use a pairing code below to connect." };
  if (s?.connection === "connecting")
    return { tone: "warn", label: "Connecting", icon: "icon-[material-symbols--sync-rounded]", spin: true, title: "Connecting to WhatsApp", detail: "Opening the session. This usually takes a few seconds." };
  return { tone: "danger", label: "Disconnected", icon: "icon-[material-symbols--link-off-rounded]", title: "WhatsApp is disconnected", detail: "The session is closed. Reconnecting automatically." };
};

export type SessionBusy = "" | "add" | "delete" | "logout" | "pairing" | "rename" | "test";

// Session API call with busy flag; messages are tagged `[id]` so the session modal can filter its activity log
export const useSessionRun = () => {
  const busy = ref<SessionBusy>("");
  const run = async (key: Exclude<SessionBusy, "">, id: string, start: string, fallback: string, call: () => Promise<{ data: any }>) => {
    addLog(`[${id}] ${start}`, "info");
    busy.value = key;
    try {
      const response = await call();
      addLog(`[${id}] ${response.data.message}`, "success");
      showToast(response.data.message, "success");
      return response.data;
    } catch (error: any) {
      const message = errorMessage(error, fallback);
      addLog(`[${id}] ${message}`, "error");
      showToast(message, "error");
    } finally {
      busy.value = "";
    }
  };
  return { busy, run };
};
