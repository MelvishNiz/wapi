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

const props = defineProps<{ keys: { id: string; name: string; combo_id: string | null }[]; combos: { id: string; name: string; sessions: string[] }[] }>();
const emit = defineEmits<{ done: [] }>();

const route = useRoute();
const router = useRouter();
const { busy, run } = useTask();
const key = computed(() => props.keys.find((k) => k.id === route.params.id));
const name = ref("");
const comboId = ref("");

// Fill once, when the list has loaded
let filled = false;
watchEffect(() => {
  if (!key.value || filled) return;
  filled = true;
  name.value = key.value.name;
  comboId.value = key.value.combo_id ?? props.combos[0]?.id ?? "";
});

const close = () => router.push("/api-keys");
const save = () =>
  run(async () => {
    await axios.put(`/panel/api/api-keys/${route.params.id}`, { name: name.value.trim(), comboId: comboId.value });
    showToast(`Saved "${name.value.trim()}"`, "success");
    addLog(`API key "${name.value.trim()}" updated`, "success");
    emit("done");
    close();
  }, "Failed to update API key");
</script>
