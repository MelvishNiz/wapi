<template>
  <Modal v-if="current" wide :title="`Session “${displayName}”`" @close="close">
    <!-- Hero: who this session is and how it's doing -->
    <template #header>
      <header class="session-hero -m-5 mb-0 border-b border-line p-5" :data-tone="status.tone" aria-live="polite">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div class="flex min-w-0 flex-1 items-center gap-4 pr-10 sm:pr-0">
            <div class="relative shrink-0">
              <div class="grid size-14 place-items-center rounded-2xl border border-line-strong bg-surface text-lg font-semibold tracking-tight text-accent">{{ initials }}</div>
              <span class="dot absolute -right-1 -bottom-1 size-4 ring-3 ring-raised" :data-tone="status.tone"></span>
            </div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                <form v-if="editingName" class="flex items-center gap-1" @submit.prevent="saveName">
                  <input ref="nameInput" v-model="nameDraft" class="field h-8 w-48 text-base" maxlength="64" :placeholder="current.id" aria-label="Session name" @keydown.esc.stop.prevent="editingName = false">
                  <button class="btn btn-sm btn-icon" type="submit" title="Save" aria-label="Save name" :disabled="busy !== ''"><i class="icon-[material-symbols--check-rounded]"></i></button>
                  <button class="btn btn-sm btn-icon" type="button" title="Cancel" aria-label="Cancel" @click="editingName = false"><i class="icon-[material-symbols--close-rounded]"></i></button>
                </form>
                <template v-else>
                  <DialogTitle class="truncate text-xl font-semibold tracking-tight">{{ displayName }}</DialogTitle>
                  <button class="btn btn-sm btn-icon" type="button" title="Rename" aria-label="Rename session" @click="startRename"><i class="icon-[material-symbols--edit-outline-rounded]"></i></button>
                </template>
                <span class="badge" :data-tone="status.tone">
                  <i :class="[status.icon, { 'animate-spin': status.spin }]" aria-hidden="true"></i>{{ status.label }}
                </span>
              </div>
              <DialogDescription class="mt-1 text-sm text-muted">{{ status.detail }}</DialogDescription>
            </div>
          </div>
          <div v-if="linked" class="flex shrink-0 gap-2 sm:mr-10">
            <button v-if="ready" class="btn btn-sm" type="button" title="Send “Test message from WAPI” to this number" :disabled="busy !== ''" @click="testSendMessage">
              <i class="icon-[material-symbols--send-rounded]"></i>{{ busy === "test" ? "Sending…" : "Send test" }}
            </button>
            <button v-if="linked" class="btn btn-sm btn-danger" type="button" :disabled="busy !== ''" @click="logout"><i class="icon-[material-symbols--logout-rounded]"></i>Log out</button>
          </div>
        </div>
      </header>
    </template>

    <div class="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <!-- Not linked: QR / pairing with steps -->
      <section v-if="!ready" class="rounded-xl border border-line bg-surface p-5" aria-labelledby="link-heading">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h3 id="link-heading" class="text-base font-semibold">Link a WhatsApp device</h3>
          <div class="segmented" role="tablist" aria-label="Link method">
            <button v-for="tab in linkTabs" :key="tab.id" type="button" role="tab" :aria-selected="linkMethod === tab.id" @click="linkMethod = tab.id">{{ tab.label }}</button>
          </div>
        </div>

        <div class="mt-5 grid items-start gap-6 sm:grid-cols-[15rem_minmax(0,1fr)]" role="tabpanel">
          <div v-if="linkMethod === 'qr'">
            <QRCode :data="current.qr_code" />
            <p class="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted">
              <i class="icon-[material-symbols--autorenew-rounded]" :class="{ 'animate-spin': !current.qr_code }" aria-hidden="true"></i>
              {{ current.qr_code ? "Refreshes every ~20 seconds" : "Waiting for a QR code…" }}
            </p>
          </div>

          <form v-else class="space-y-4" @submit.prevent="requestPairingCode">
            <div>
              <label for="pairing-phone" class="label">Phone number</label>
              <input id="pairing-phone" v-model.trim="pairingPhoneNumber" class="field tabular" placeholder="628123456789" inputmode="tel" autocomplete="tel" required>
              <p class="hint">Country code first, digits only.</p>
            </div>
            <button class="btn btn-primary w-full" type="submit" :disabled="busy !== '' || pairingPhoneNumber.length < 8">{{ busy === "pairing" ? "Requesting…" : "Get pairing code" }}</button>
          </form>

          <div class="min-w-0">
            <ol class="space-y-3">
              <li v-for="(step, i) in steps" :key="step" class="flex gap-3 text-sm">
                <span class="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent tabular">{{ i + 1 }}</span>
                <span class="pt-0.5" v-html="step"></span>
              </li>
            </ol>

            <div v-if="linkMethod === 'pairing' && current.pairing.code" class="mt-5 rounded-xl border border-accent/40 bg-accent-soft p-4">
              <div class="flex items-center justify-between gap-2">
                <p class="min-w-0 truncate text-xs text-muted">Code for <span class="tabular font-medium text-ink">+{{ current.pairing.phone_number }}</span></p>
                <button class="btn btn-sm btn-icon shrink-0" type="button" title="Copy code" aria-label="Copy code" @click="copy(current.pairing.code, 'Pairing code')"><i class="icon-[material-symbols--content-copy-rounded]"></i></button>
              </div>
              <div class="mt-3 flex items-center gap-1 font-mono text-lg font-semibold" role="text" :aria-label="current.pairing.code">
                <template v-for="(char, i) in current.pairing.code" :key="i">
                  <span v-if="i === 4" class="shrink-0 text-faint" aria-hidden="true">–</span>
                  <span class="grid h-10 min-w-0 max-w-9 flex-1 place-items-center rounded-md border border-line-strong bg-surface" aria-hidden="true">{{ char }}</span>
                </template>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Linked: device facts + quick actions -->
      <section v-else class="self-start overflow-hidden rounded-xl border border-line bg-surface" aria-labelledby="link-heading">
        <div class="flex items-center gap-2 border-b border-line px-4 py-3">
          <i class="icon-[material-symbols--smartphone-outline-rounded] text-muted" aria-hidden="true"></i>
          <h3 id="link-heading" class="flex-1 text-sm font-semibold">Linked device</h3>
        </div>
        <dl class="divide-y divide-line text-sm">
          <div v-for="fact in facts" :key="fact.label" class="group flex items-center gap-4 px-4 py-2.5 transition-colors hover:bg-sunken">
            <dt class="flex w-24 shrink-0 items-center gap-2 text-muted"><i :class="fact.icon" class="text-faint" aria-hidden="true"></i>{{ fact.label }}</dt>
            <dd class="min-w-0 flex-1 truncate" :class="fact.mono ? 'font-mono text-[0.8125rem]' : 'tabular font-medium'" :title="fact.value">{{ fact.value }}</dd>
            <button class="btn btn-sm btn-icon -my-1 border-transparent bg-transparent text-faint opacity-0 group-hover:opacity-100 hover:text-ink focus-visible:opacity-100" type="button" :aria-label="`Copy ${fact.label}`" :title="`Copy ${fact.label}`" @click="copy(fact.value, fact.label)">
              <i class="icon-[material-symbols--content-copy-outline-rounded]"></i>
            </button>
          </div>
        </dl>
      </section>

      <!-- Activity timeline for this session -->
      <section class="flex flex-col rounded-xl border border-line bg-surface" aria-labelledby="log-heading">
        <div class="flex items-center gap-2 border-b border-line px-4 py-3">
          <i class="icon-[material-symbols--history-rounded] text-muted" aria-hidden="true"></i>
          <h3 id="log-heading" class="flex-1 text-sm font-semibold">Activity <span class="tabular font-normal text-faint">{{ sessionLogs.length }}</span></h3>
          <button class="btn btn-sm" type="button" :disabled="logs.length === 0" @click="clearLog">Clear</button>
        </div>
        <!-- Fixed height: dialog opens at full size instead of growing as logs arrive -->
        <ol v-if="sessionLogs.length" class="h-96 overflow-y-auto px-4 py-3 text-[0.8125rem]">
          <li v-for="log in sessionLogs" :key="log.id" class="timeline-item relative flex gap-3 pb-4 last:pb-0">
            <span class="dot mt-1.5 size-2.5 ring-4 ring-surface" :data-tone="levelTone[log.level]" :class="{ 'bg-line-strong': !levelTone[log.level] }"></span>
            <div class="min-w-0 flex-1">
              <p class="break-words" :class="{ 'text-danger-text': log.level === 'error' }">{{ log.message.replace(`[${current.id}] `, "") }}</p>
              <time class="tabular font-mono text-xs text-faint" :datetime="log.time.toISOString()">{{ formatTime(log.time) }}</time>
            </div>
          </li>
        </ol>
        <div v-else class="flex h-96 flex-col items-center justify-center gap-2 px-4 text-center">
          <i class="icon-[material-symbols--notes-rounded] text-3xl text-faint" aria-hidden="true"></i>
          <p class="text-sm text-muted">Nothing logged for this session yet.</p>
        </div>
      </section>
    </div>
  </Modal>
</template>

<script setup lang="ts">
import { DialogDescription, DialogTitle } from "@headlessui/vue";
import axios from "axios";
import { computed, nextTick, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { confirmDialog, confirmState } from "../../confirm";
import { phoneOf, sessionStatus, useSessionRun } from "../../session";
import { addLog, clearLog, logs, online, sessions, showToast } from "../../state";
import type { LogLevel, Tone } from "../../types";
import Modal from "../BaseModal.vue";
import QRCode from "../QRCode.vue";

const route = useRoute();
const router = useRouter();
const { busy, run } = useSessionRun();

const id = computed(() => String(route.params.id));
const base = computed(() => `/panel/api/sessions/${encodeURIComponent(id.value)}`);
const current = computed(() => sessions.value.find((s) => s.id === id.value));
const status = computed(() => sessionStatus(current.value, online.value));
const ready = computed(() => current.value?.state === "READY");
// Linked but momentarily disconnected still needs Log out
const linked = computed(() => ready.value || !!current.value?.user?.id);

const displayName = computed(() => current.value?.name || id.value);
const editingName = ref(false);
const nameDraft = ref("");
const nameInput = ref<HTMLInputElement>();
const startRename = async () => {
  nameDraft.value = current.value?.name || "";
  editingName.value = true;
  await nextTick();
  nameInput.value?.focus();
};
const saveName = async () => {
  if (await run("rename", id.value, "Renaming session", "Failed to rename session", () => axios.patch(base.value, { name: nameDraft.value }))) editingName.value = false;
};
const initials = computed(() => {
  const words = displayName.value.split(/[\s_-]+/).filter(Boolean);
  return words.slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
});

type Fact = { label: string; value: string; icon: string; mono?: boolean };
const facts = computed((): Fact[] => {
  const s = current.value;
  if (!s) return [];
  const list: Fact[] = [];
  if (s.user.id) list.push({ label: "JID", value: s.user.id, icon: "icon-[material-symbols--alternate-email-rounded]", mono: true });
  if (s.user.lid) list.push({ label: "LID", value: s.user.lid, icon: "icon-[material-symbols--fingerprint-rounded]", mono: true });
  return list;
});

// Clicking the global confirm dialog counts as an outside click here; closing would drop :id mid-action
const close = () => confirmState.open || router.push("/sessions");

const linkTabs = [
  { id: "qr", label: "QR code" },
  { id: "pairing", label: "Pairing code" },
] as const;
const linkMethod = ref<"qr" | "pairing">("qr");
const pairingPhoneNumber = ref("");

// Static strings only; rendered with v-html for the <b> emphasis
const steps = computed(() => [
  "Open <b>WhatsApp</b> on your phone.",
  "Go to <b>Settings</b> › <b>Linked devices</b>.",
  "Tap <b>Link a device</b>.",
  linkMethod.value === "qr" ? "Point the phone at this QR code." : "Tap <b>Link with phone number instead</b> and enter the code.",
]);

const sessionLogs = computed(() => logs.value.filter((log) => log.message.startsWith(`[${id.value}] `)));
const levelTone: Record<LogLevel, Tone | undefined> = { error: "danger", success: "ok", info: undefined, default: undefined };
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const formatTime = (date: Date) => timeFormat.format(date);

const logout = async () => {
  if (!(await confirmDialog({ title: "Log out this device?", message: "This number stops sending and receiving until you link it again.", confirmLabel: "Log out", danger: true }))) return;
  run("logout", id.value, "Logging out", "Logout failed", () => axios.post(`${base.value}/logout`, {}));
};
const testSendMessage = () => {
  const to = current.value && phoneOf(current.value);
  if (!to) return addLog(`[${id.value}] No linked number to send to`, "error");
  run("test", id.value, `Sending test message to +${to}`, "Failed to send message", () => axios.post(`${base.value}/send-message`, { to, message: "Test message from WAPI" }));
};
const requestPairingCode = () =>
  run("pairing", id.value, `Requesting pairing code for ${pairingPhoneNumber.value}`, "Failed to request pairing code", () =>
    axios.post(`${base.value}/pairing-code`, { phone_number: pairingPhoneNumber.value }),
  );
const copy = async (text: string, label: string) => {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${label} copied`, "success");
  } catch {
    showToast("Copy failed. Select the text and copy it manually.", "error");
  }
};
</script>
