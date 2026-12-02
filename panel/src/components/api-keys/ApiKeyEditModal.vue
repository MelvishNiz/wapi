<template>
  <Modal v-if="key" :title="`Edit “${key.name}”`" description="The key itself stays the same. Use Regenerate to rotate it." @close="close">
    <form class="mt-5 space-y-4" @submit.prevent="save">
      <label class="block">
        <span class="label">Name</span>
        <input v-model="name" class="field mt-1" maxlength="64" required>
      </label>
      <label class="block">
        <span class="label">Combo</span>
        <select v-model="comboId" class="field mt-1" required>
          <option v-for="c in combos" :key="c.id" :value="c.id">{{ c.name }} ({{ c.sessions.length }} sessions)</option>
        </select>
      </label>
      <div>
        <span class="label">Expires</span>
        <div class="mt-1 flex flex-wrap items-center gap-3">
          <div class="segmented" role="group" aria-label="Expiry">
            <button type="button" :aria-pressed="!expires" @click="expires = false">Never</button>
            <button type="button" :aria-pressed="expires" @click="expires = true">Date</button>
          </div>
          <input v-if="expires" v-model="date" type="date" class="field w-auto" required aria-label="Expiry date">
        </div>
        <p class="hint">A past date disables the key right away.</p>
      </div>
      <div class="flex justify-end gap-2 pt-1">
        <button class="btn" type="button" @click="close">Cancel</button>
        <button class="btn btn-primary" type="submit" :disabled="busy">Save</button>
      </div>
    </form>
  </Modal>
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, ref, watchEffect } from "vue";
import { useRoute, useRouter } from "vue-router";
import { addLog, showToast, useTask } from "../../state";
import Modal from "../BaseModal.vue";

const props = defineProps<{ keys: { id: string; name: string; combo_id: string | null; expires_at: number | null }[]; combos: { id: string; name: string; sessions: string[] }[] }>();
const emit = defineEmits<{ done: [] }>();

const route = useRoute();
const router = useRouter();
const { busy, run } = useTask();
const key = computed(() => props.keys.find((k) => k.id === route.params.id));
const name = ref("");
const comboId = ref("");
const expires = ref(false);
const date = ref("");
// Local yyyy-mm-dd, matching the date input
const toDate = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

// Fill once, when the list has loaded
let filled = false;
watchEffect(() => {
  if (!key.value || filled) return;
  filled = true;
  name.value = key.value.name;
  comboId.value = key.value.combo_id ?? props.combos[0]?.id ?? "";
  expires.value = key.value.expires_at !== null;
  date.value = key.value.expires_at ? toDate(key.value.expires_at) : "";
});

// Unchanged date keeps the exact original time; a new date expires at the end of that day
const expiresAt = () => {
  if (!expires.value) return null;
  const original = key.value?.expires_at;
  return original && toDate(original) === date.value ? original : new Date(`${date.value}T23:59:59`).getTime();
};

const close = () => router.push("/api-keys");
const save = () =>
  run(async () => {
    await axios.put(`/panel/api/api-keys/${route.params.id}`, { name: name.value.trim(), comboId: comboId.value, expiresAt: expiresAt() });
    showToast(`Saved "${name.value.trim()}"`, "success");
    addLog(`API key "${name.value.trim()}" updated`, "success");
    emit("done");
    close();
  }, "Failed to update API key");
</script>
