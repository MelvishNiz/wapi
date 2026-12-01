<template>
  <div class="w-full px-4 py-6 sm:px-6 lg:px-8">
    <Modal :open="formOpen" title="New API key" description="Name it after the app that will use it, so you know what breaks if you delete it." @close="formOpen = false">
      <form class="mt-5 space-y-4" @submit.prevent="create">
        <label class="block">
          <span class="label">Name</span>
          <input v-model="name" class="field mt-1" maxlength="64" required placeholder="e.g. billing-service">
        </label>
        <div>
          <span class="label">Key</span>
          <div class="segmented mt-1" role="group" aria-label="Key">
            <button type="button" :aria-pressed="!customKeyOn" @click="customKeyOn = false">Generate</button>
            <button type="button" :aria-pressed="customKeyOn" @click="customKeyOn = true">Custom</button>
          </div>
          <template v-if="customKeyOn">
            <input v-model.trim="customKey" class="field mt-2 font-mono" minlength="16" maxlength="128" pattern="[\x21-\x7E]+" required spellcheck="false" autocomplete="off" placeholder="at least 16 characters" aria-label="Custom key">
            <p class="hint">16–128 characters, no spaces. Use something hard to guess.</p>
          </template>
        </div>
        <div>
          <span class="label">Expires</span>
          <div class="mt-1 flex flex-wrap items-center gap-3">
            <div class="segmented" role="group" aria-label="Expiry">
              <button v-for="option in expiryOptions" :key="option.value" type="button" :aria-pressed="expiry === option.value" @click="expiry = option.value">{{ option.label }}</button>
            </div>
            <input v-if="expiry === 'custom'" v-model="customDate" type="date" class="field w-auto" :min="tomorrow" required aria-label="Expiry date">
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-1">
          <button class="btn" type="button" @click="formOpen = false">Cancel</button>
          <button class="btn btn-primary" type="submit" :disabled="busy">Create key</button>
        </div>
      </form>
    </Modal>

    <Modal :open="revealOpen" :title="`API key “${revealed?.name}”`" description="Send it in the access_token header. Keep it secret." @close="revealOpen = false">
      <div class="mt-5 flex gap-2">
        <input class="field font-mono" :value="revealed?.key" readonly aria-label="API key" @focus="($event.target as HTMLInputElement).select()">
        <button class="btn" type="button" @click="copy(revealed!.key)"><i class="icon-[material-symbols--content-copy-rounded]"></i>Copy</button>
      </div>
      <div class="mt-5 flex justify-end">
        <button class="btn btn-primary" type="button" @click="revealOpen = false">Done</button>
      </div>
    </Modal>

    <div class="space-y-6">
      <section class="panel" aria-labelledby="keys-heading">
        <div class="flex items-center gap-3 border-b border-line px-4 py-3">
          <h2 id="keys-heading" class="flex-1 text-base font-semibold">Keys <span class="tabular font-normal text-faint">{{ keys.length }}</span></h2>
          <button class="btn btn-primary btn-sm" type="button" @click="formOpen = true"><i class="icon-[material-symbols--add-rounded]"></i>New key</button>
        </div>
        <div v-if="!loading && keys.length === 0" class="px-6 py-12 text-center">
          <p class="font-medium">No API keys yet</p>
          <p class="mx-auto mt-1 max-w-sm text-sm text-muted">The REST API rejects every request until you create a key.</p>
        </div>
        <ul v-else class="divide-y divide-line">
          <li v-for="key in keys" :key="key.id" class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
            <div class="min-w-0 flex-1">
              <p class="flex items-center gap-2 font-medium">
                <span class="truncate">{{ key.name }}</span>
                <span v-if="isExpired(key)" class="badge" data-tone="danger">Expired</span>
              </p>
              <p class="tabular text-sm text-muted">
                <code class="font-mono">{{ key.prefix }}…</code>
                · created {{ fmt(key.created_at) }}
                · {{ key.expires_at ? `${isExpired(key) ? "expired" : "expires"} ${fmt(key.expires_at)}` : "never expires" }}
                · {{ key.last_used_at ? `last used ${fmt(key.last_used_at, true)}` : "never used" }}
              </p>
            </div>
            <button class="btn btn-sm" type="button" :disabled="busy" @click="view(key)"><i class="icon-[material-symbols--visibility-outline-rounded]"></i>View</button>
            <button class="btn btn-sm" type="button" :disabled="busy" @click="regenerate(key)"><i class="icon-[material-symbols--autorenew-rounded]"></i>Regenerate</button>
            <button class="btn btn-icon btn-danger" type="button" :aria-label="`Delete ${key.name}`" title="Delete" :disabled="busy" @click="remove(key)">
              <i class="icon-[material-symbols--delete-outline-rounded]"></i>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import axios from "axios";
import { onMounted, ref } from "vue";
import { confirmDialog } from "../confirm";
import type { LogLevel, ToastType } from "../types";
import Modal from "./Modal.vue";

type ApiKey = { id: string; name: string; prefix: string; expires_at: number | null; created_at: number; last_used_at: number | null };

const props = defineProps<{ addLog: (message: string, level?: LogLevel) => void; showToast: (message: string, type?: ToastType) => void }>();
const API = "/panel/api/api-keys";
const DAY = 86_400_000;

const keys = ref<ApiKey[]>([]);
const loading = ref(true);
const busy = ref(false);
const formOpen = ref(false);
const name = ref("");
const expiry = ref("never");
const customDate = ref("");
const customKeyOn = ref(false);
const customKey = ref("");
const revealed = ref<{ name: string; key: string } | null>(null);
const revealOpen = ref(false); // separate flag so the closing animation keeps its content
const expiryOptions = [
  { value: "never", label: "Never" },
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "custom", label: "Date" },
];
const tomorrow = new Date(Date.now() + DAY).toISOString().slice(0, 10);

const fmt = (ms: number, time = false) => new Date(ms).toLocaleString(undefined, time ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" });
const isExpired = (key: ApiKey) => key.expires_at !== null && key.expires_at <= Date.now();
const errorMessage = (error: any, fallback: string) => error.response?.data?.message || (typeof error.response?.data === "string" ? error.response.data : "") || fallback;

const run = async (task: () => Promise<void>, fallback: string) => {
  busy.value = true;
  try {
    await task();
  } catch (error) {
    const message = errorMessage(error, fallback);
    props.showToast(message, "error");
    props.addLog(message, "error");
  } finally {
    busy.value = false;
  }
};

const load = async () => {
  await run(async () => {
    keys.value = (await axios.get(API)).data.keys;
  }, "Failed to load API keys");
  loading.value = false;
};

const create = () =>
  run(async () => {
    const expiresAt = expiry.value === "never" ? null : expiry.value === "custom" ? new Date(`${customDate.value}T23:59:59`).getTime() : Date.now() + Number(expiry.value) * DAY;
    const { key } = (await axios.post(API, { name: name.value.trim(), expiresAt, key: customKeyOn.value ? customKey.value : "" })).data;
    revealed.value = { name: name.value.trim(), key };
    revealOpen.value = true;
    props.addLog(`API key "${name.value.trim()}" created`, "success");
    name.value = "";
    expiry.value = "never";
    customKeyOn.value = false;
    customKey.value = "";
    formOpen.value = false;
    await load();
  }, "Failed to create API key");

const view = (key: ApiKey) =>
  run(async () => {
    const plain: string | null = (await axios.get(`${API}/${key.id}/key`)).data.key;
    if (!plain) return props.showToast("This key was created before keys were viewable. Regenerate it to view.", "warning");
    revealed.value = { name: key.name, key: plain };
    revealOpen.value = true;
  }, "Failed to load API key");

const regenerate = async (key: ApiKey) => {
  if (
    !(await confirmDialog({
      title: `Regenerate “${key.name}”?`,
      message: "The current key stops working immediately. Update every app that uses it with the new key.",
      confirmLabel: "Regenerate",
      danger: true,
    }))
  )
    return;
  return run(async () => {
    revealed.value = { name: key.name, key: (await axios.post(`${API}/${key.id}/regenerate`)).data.key };
    revealOpen.value = true;
    props.addLog(`API key "${key.name}" regenerated`, "success");
    await load();
  }, "Failed to regenerate API key");
};

const remove = async (key: ApiKey) => {
  if (!(await confirmDialog({ title: `Delete “${key.name}”?`, message: "Apps using this key lose access immediately. This can't be undone.", confirmLabel: "Delete key", danger: true }))) return;
  return run(async () => {
    await axios.delete(`${API}/${key.id}`);
    props.showToast(`Deleted "${key.name}"`, "success");
    props.addLog(`API key "${key.name}" deleted`, "info");
    await load();
  }, "Failed to delete API key");
};

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    props.showToast("Copied", "success");
  } catch {
    props.showToast("Copy failed, select the key and copy it manually", "warning");
  }
};

onMounted(load);
</script>
