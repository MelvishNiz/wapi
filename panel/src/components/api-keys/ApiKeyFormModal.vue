<template>
  <Modal title="New API key" description="Name it after the app that will use it, so you know what breaks if you delete it." @close="close">
    <form class="mt-5 space-y-4" @submit.prevent="create">
      <label class="block">
        <span class="label">Name</span>
        <input v-model="name" class="field mt-1" maxlength="64" required placeholder="e.g. billing-service">
      </label>
      <label class="block">
        <span class="label">Combo</span>
        <select v-model="comboId" class="field mt-1" required>
          <option v-for="c in combos" :key="c.id" :value="c.id">{{ c.name }} ({{ c.sessions.length }} sessions)</option>
        </select>
        <span class="hint">Sessions this key sends through. Manage them on the Combos page.</span>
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
        <button class="btn" type="button" @click="close">Cancel</button>
        <button class="btn btn-primary" type="submit" :disabled="busy">Create key</button>
      </div>
    </form>
  </Modal>
</template>

<script setup lang="ts">
import axios from "axios";
import { ref, watch } from "vue";
import { useRouter } from "vue-router";
import { addLog, useTask } from "../../state";
import Modal from "../BaseModal.vue";

const props = defineProps<{ combos: { id: string; name: string; sessions: string[] }[] }>();
const emit = defineEmits<{ done: [] }>();

const DAY = 86_400_000;
const router = useRouter();
const { busy, run } = useTask();

const name = ref("");
const comboId = ref("");
const expiry = ref("never");
const customDate = ref("");
const customKeyOn = ref(false);
const customKey = ref("");
const expiryOptions = [
  { value: "never", label: "Never" },
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "custom", label: "Date" },
];
const tomorrow = new Date(Date.now() + DAY).toISOString().slice(0, 10);

// Combos load with the page; default to the first one
watch(
  () => props.combos,
  (list) => {
    if (!comboId.value) comboId.value = list[0]?.id ?? "";
  },
  { immediate: true },
);

const close = () => router.push("/api-keys");
const create = () =>
  run(async () => {
    const expiresAt = expiry.value === "never" ? null : expiry.value === "custom" ? new Date(`${customDate.value}T23:59:59`).getTime() : Date.now() + Number(expiry.value) * DAY;
    const { id } = (await axios.post("/panel/api/api-keys", { name: name.value.trim(), expiresAt, comboId: comboId.value, key: customKeyOn.value ? customKey.value : "" })).data;
    addLog(`API key "${name.value.trim()}" created`, "success");
    emit("done");
    router.push(`/api-keys/${id}/key`);
  }, "Failed to create API key");
</script>
