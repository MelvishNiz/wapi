<template>
  <div class="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">

    <section class="panel flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6" aria-live="polite">
      <div class="status-icon" :data-tone="status.tone">
        <i :class="[status.icon, { 'animate-spin': status.spin }]" class="text-2xl" aria-hidden="true"></i>
      </div>
      <div class="min-w-0 flex-1">
        <h2 class="text-lg font-semibold tracking-tight text-balance">{{ status.title }}</h2>
        <p class="mt-0.5 text-sm text-muted">{{ status.detail }}</p>
        <dl class="mt-3 flex flex-wrap gap-2 text-xs">
          <div class="flex gap-1.5 rounded-md border border-line bg-sunken px-2 py-1"><dt class="text-faint">state</dt><dd class="font-mono">{{ data.state }}</dd></div>
          <div class="flex gap-1.5 rounded-md border border-line bg-sunken px-2 py-1"><dt class="text-faint">connection</dt><dd class="font-mono">{{ data.connection || "none" }}</dd></div>
        </dl>
      </div>
      <div class="flex flex-wrap gap-2">
        <button class="btn" type="button" :disabled="busy !== ''" @click="restartSession">
          <i class="icon-[material-symbols--restart-alt-rounded]" :class="{ 'animate-spin': busy === 'restart' }"></i>Restart
        </button>
        <button v-if="isSessionReady" class="btn btn-danger" type="button" :disabled="busy !== ''" @click="logout">
          <i class="icon-[material-symbols--logout-rounded]"></i>Log out
        </button>
      </div>
    </section>

    <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <!-- Link device / linked device -->
      <section class="panel p-5 sm:p-6" aria-labelledby="link-heading">
        <template v-if="!isSessionReady">
          <h2 id="link-heading" class="text-base font-semibold">Link a WhatsApp device</h2>
          <p class="mt-1 text-sm text-muted">On the phone: WhatsApp &rsaquo; Settings &rsaquo; Linked devices &rsaquo; Link a device.</p>

          <div class="segmented mt-5" role="tablist" aria-label="Link method">
            <button
              v-for="tab in linkTabs"
              :key="tab.id"
              type="button"
              role="tab"
              :aria-selected="linkMethod === tab.id"
              @click="linkMethod = tab.id"
            >
              {{ tab.label }}
            </button>
          </div>

          <div v-if="linkMethod === 'qr'" class="mt-5" role="tabpanel">
            <QRCode :data="data.qrcode" />
            <p class="mt-3 text-center text-sm text-muted">{{ data.qrcode ? "The code refreshes automatically every ~20 seconds." : "Waiting for the server to issue a QR code…" }}</p>
          </div>

          <form v-else class="mt-5 space-y-4" role="tabpanel" @submit.prevent="requestPairingCode">
            <div>
              <label for="pairing-phone" class="label">Phone number</label>
              <div class="flex gap-2">
                <input id="pairing-phone" v-model.trim="pairingPhoneNumber" class="field tabular" placeholder="628123456789" inputmode="tel" autocomplete="tel" required>
                <button class="btn btn-primary shrink-0" type="submit" :disabled="busy !== '' || pairingPhoneNumber.length < 8">
                  {{ busy === "pairing" ? "Requesting…" : "Get code" }}
                </button>
              </div>
              <p class="hint">Country code first, digits only.</p>
            </div>

            <div v-if="data.pairing.code" class="rounded-lg border border-line bg-sunken p-4">
              <p class="text-sm text-muted">Enter this code on <span class="tabular font-medium text-ink">+{{ data.pairing.phone_number }}</span> under <em>Link with phone number instead</em>.</p>
              <div class="mt-3 flex items-center justify-between gap-3">
                <span class="tabular font-mono text-3xl font-semibold tracking-[0.18em]">{{ formatPairingCode(data.pairing.code) }}</span>
                <button class="btn btn-icon" type="button" title="Copy code" aria-label="Copy code" @click="copyPairingCode">
                  <i class="icon-[material-symbols--content-copy-rounded]"></i>
                </button>
              </div>
            </div>
          </form>
        </template>

        <template v-else>
          <h2 id="link-heading" class="text-base font-semibold">Linked device</h2>
          <dl class="mt-3 divide-y divide-line border-y border-line text-sm">
            <div v-if="account.name" class="flex justify-between gap-4 py-3"><dt class="text-muted">Name</dt><dd class="truncate font-medium">{{ account.name }}</dd></div>
            <div class="flex justify-between gap-4 py-3"><dt class="text-muted">Number</dt><dd class="tabular font-medium">+{{ account.number }}</dd></div>
            <div class="flex justify-between gap-4 py-3"><dt class="text-muted">JID</dt><dd class="truncate font-mono text-[0.8125rem]" :title="data.user.id || ''">{{ data.user.id }}</dd></div>
            <div v-if="data.user.lid" class="flex justify-between gap-4 py-3"><dt class="text-muted">LID</dt><dd class="truncate font-mono text-[0.8125rem]" :title="data.user.lid">{{ data.user.lid }}</dd></div>
          </dl>
          <div class="mt-5 flex flex-wrap items-center gap-3">
            <button class="btn btn-primary" type="button" :disabled="busy !== ''" @click="testSendMessage">
              <i class="icon-[material-symbols--send-rounded]"></i>{{ busy === "test" ? "Sending…" : "Send test message" }}
            </button>
            <span class="text-sm text-muted">Sends a message to this number.</span>
          </div>
        </template>
      </section>

      <!-- Transmission log -->
      <section class="panel flex flex-col self-start" aria-labelledby="log-heading">
        <div class="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
          <h2 id="log-heading" class="text-base font-semibold">Activity</h2>
          <div class="segmented" role="group" aria-label="Filter log">
            <button
              v-for="filter in logFilters"
              :key="filter.id"
              type="button"
              :aria-pressed="logFilter === filter.id"
              @click="logFilter = filter.id"
            >
              {{ filter.label }}<span v-if="filter.id === 'error' && errorCount" class="tabular ml-1">{{ errorCount }}</span>
            </button>
          </div>
          <button class="btn btn-sm ml-auto" type="button" :disabled="logs.length === 0" @click="clearLog">Clear</button>
        </div>
        <ol v-if="visibleLogs.length" class="max-h-[26rem] flex-1 overflow-y-auto py-1 text-[0.8125rem]">
          <li v-for="log in visibleLogs" :key="log.id" class="grid grid-cols-[auto_auto_minmax(0,1fr)] items-baseline gap-3 px-5 py-1.5 hover:bg-sunken">
            <time class="tabular font-mono text-faint" :datetime="log.time.toISOString()">{{ formatTime(log.time) }}</time>
            <span class="w-14 text-xs font-semibold uppercase tracking-wide" :class="levelClass[log.level]">{{ levelLabel[log.level] }}</span>
            <span class="break-words">{{ log.message }}</span>
          </li>
        </ol>
        <div v-else class="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <p class="text-sm font-medium">{{ logs.length ? "No errors in this session" : "Nothing logged yet" }}</p>
          <p class="mt-1 max-w-xs text-sm text-muted">Session changes and actions you take from this browser appear here.</p>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, ref } from "vue";
import { confirmDialog } from "../confirm";
import type { LogEntry, LogLevel, SessionData, SessionStatus, ToastType } from "../types";
import QRCode from "./QRCode.vue";

const props = defineProps<{
  data: SessionData;
  status: SessionStatus;
  account: { name: string; number: string };
  isSessionReady: boolean;
  logs: LogEntry[];
  addLog: (message: string, level?: LogLevel) => void;
  showToast: (message: string, type?: ToastType) => void;
  clearLog: () => void;
}>();

const linkTabs = [
  { id: "qr", label: "QR code" },
  { id: "pairing", label: "Pairing code" },
] as const;
const linkMethod = ref<"qr" | "pairing">("qr");
const pairingPhoneNumber = ref("");
const busy = ref<"" | "restart" | "logout" | "pairing" | "test">("");

const logFilters = [
  { id: "all", label: "All" },
  { id: "error", label: "Errors" },
] as const;
const logFilter = ref<"all" | "error">("all");
const errorCount = computed(() => props.logs.filter((log) => log.level === "error").length);
const visibleLogs = computed(() => (logFilter.value === "error" ? props.logs.filter((log) => log.level === "error") : props.logs));
const levelLabel: Record<LogLevel, string> = { error: "Error", info: "Info", success: "OK", default: "Log" };
const levelClass: Record<LogLevel, string> = { error: "text-danger-text", info: "text-muted", success: "text-ok-text", default: "text-faint" };
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const formatTime = (date: Date) => timeFormat.format(date);

const errorMessage = (error: any, fallback: string) => error.response?.data?.message || (typeof error.response?.data === "string" ? error.response.data : "") || fallback;
const run = async (key: Exclude<typeof busy.value, "">, start: string, fallback: string, call: () => Promise<{ data: any }>) => {
  props.addLog(start, "info");
  busy.value = key;
  try {
    const response = await call();
    props.addLog(response.data.message, "success");
    props.showToast(response.data.message, "success");
    return response.data;
  } catch (error: any) {
    const message = errorMessage(error, fallback);
    props.addLog(message, "error");
    props.showToast(message, "error");
  } finally {
    busy.value = "";
  }
};

const restartSession = async () => {
  if (!(await confirmDialog({ title: "Restart the WhatsApp session?", message: "Messages can't be sent or received for a few seconds while it reconnects.", confirmLabel: "Restart" }))) return;
  run("restart", "Restarting session", "Restart failed", () => axios.post(`/panel/api/restart`, {}));
};
const logout = async () => {
  if (
    !(await confirmDialog({
      title: "Log out this device?",
      message: "WAPI stops sending and receiving until you link WhatsApp again with a QR or pairing code.",
      confirmLabel: "Log out",
      danger: true,
    }))
  )
    return;
  run("logout", "Logging out", "Logout failed", () => axios.post(`/panel/api/logout`, {}));
};
const testSendMessage = () => {
  const to = props.account.number;
  if (!to) return props.addLog("No linked number to send to", "error");
  run("test", `Sending test message to +${to}`, "Failed to send message", () => axios.post(`/panel/api/send-message`, { to, message: "Test message from WAPI" }));
};
const requestPairingCode = async () => {
  const result = await run("pairing", `Requesting pairing code for ${pairingPhoneNumber.value}`, "Failed to request pairing code", () =>
    axios.post(`/panel/api/pairing-code`, { phone_number: pairingPhoneNumber.value }),
  );
  if (!result) return;
  props.data.pairing.code = result.pairing_code;
  props.data.pairing.phone_number = result.phone_number;
  props.data.pairing.requested_at = Date.now();
};
const copyPairingCode = async () => {
  try {
    await navigator.clipboard.writeText(props.data.pairing.code);
    props.showToast("Pairing code copied", "success");
  } catch {
    props.showToast("Copy failed. Select the code and copy it manually.", "error");
  }
};
const formatPairingCode = (code: string) => code.replace(/(.{4})/g, "$1 ").trim();
</script>
