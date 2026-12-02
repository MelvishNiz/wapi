import { ref } from "vue";
import type { LogEntry, LogLevel, ToastType, WaSession } from "./types";

// App-wide state: written by the shell (SSE stream), read by every routed page and modal
export const sessions = ref<WaSession[]>([]);
export const online = ref(false);
export const currentUser = ref("");

// Activity log: newest first, capped
export const logs = ref<LogEntry[]>([]);
let logSeq = 0;
export const addLog = (message: string, level: LogLevel = "default") => {
  logs.value.unshift({ id: ++logSeq, time: new Date(), level, message });
  if (logs.value.length > 300) logs.value.length = 300;
};
export const clearLog = () => {
  logs.value = [];
};

// Toasts rendered by the shell (text only, never innerHTML)
export const toasts = ref<{ id: number; type: ToastType; message: string }[]>([]);
let toastSeq = 0;
export const showToast = (message: string, type: ToastType = "info") => {
  const id = ++toastSeq;
  toasts.value.push({ id, type, message: String(message) });
  setTimeout(() => {
    toasts.value = toasts.value.filter((toast) => toast.id !== id);
  }, 4000);
};

export const errorMessage = (error: any, fallback: string) => error.response?.data?.message || (typeof error.response?.data === "string" ? error.response.data : "") || fallback;
export const notifyFail = (error: any, fallback: string) => {
  const message = errorMessage(error, fallback);
  showToast(message, "error");
  addLog(message, "error");
};

// Async task with a busy flag; failures toast + log
export const useTask = () => {
  const busy = ref(false);
  const run = async <T>(task: () => Promise<T>, fallback: string) => {
    busy.value = true;
    try {
      return await task();
    } catch (error) {
      notifyFail(error, fallback);
    } finally {
      busy.value = false;
    }
  };
  return { busy, run };
};
