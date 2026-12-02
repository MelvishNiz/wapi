<template>
  <Modal v-if="ready" :title="editing ? `Edit “${editing.name}”` : 'New combo'" description="API keys bound to this combo send through its sessions." @close="close">
    <form class="mt-5 space-y-4" @submit.prevent="save">
      <label class="block">
        <span class="label">Name</span>
        <input v-model="name" class="field mt-1" maxlength="64" required placeholder="e.g. billing">
      </label>
      <fieldset>
        <legend class="label">Sessions</legend>
        <p v-if="!sessions.length" class="hint">No sessions yet. Add one on the Sessions page.</p>
        <label v-for="s in sessions" :key="s.id" class="mt-1 flex items-center gap-2 text-sm">
          <input v-model="picked" type="checkbox" :value="s.id">
          <span class="dot" :data-tone="s.state === 'READY' ? 'ok' : 'warn'"></span>{{ s.name || s.id }}
          <span v-if="s.user?.id" class="tabular text-muted">+{{ s.user.id.split(":")[0]?.split("@")[0] }}</span>
        </label>
      </fieldset>
      <div class="flex justify-end gap-2 pt-1">
        <button class="btn" type="button" @click="close">Cancel</button>
        <button class="btn btn-primary" type="submit" :disabled="busy">{{ editing ? "Save" : "Create combo" }}</button>
      </div>
    </form>
  </Modal>
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, ref, watchEffect } from "vue";
import { useRoute, useRouter } from "vue-router";
import { sessions, showToast, useTask } from "../../state";
import Modal from "../BaseModal.vue";

type Combo = { id: string; name: string; sessions: string[] };
const props = defineProps<{ combos: Combo[] }>();
const emit = defineEmits<{ done: [] }>();

const route = useRoute();
const router = useRouter();
const { busy, run } = useTask();
const editing = computed(() => props.combos.find((c) => c.id === route.params.id));
// Edit route waits for the list; unknown id goes back
const ready = computed(() => !route.params.id || !!editing.value);
const name = ref("");
const picked = ref<string[]>([]);

let filled = false;
watchEffect(() => {
  if (!ready.value || filled) return;
  filled = true;
  name.value = editing.value?.name ?? "";
  picked.value = [...(editing.value?.sessions ?? [])];
});

const close = () => router.push("/combos");
const save = () =>
  run(async () => {
    const body = { name: name.value.trim(), sessions: picked.value };
    if (editing.value) await axios.put(`/panel/api/combos/${editing.value.id}`, body);
    else await axios.post("/panel/api/combos", body);
    showToast(`Saved "${body.name}"`, "success");
    emit("done");
    close();
  }, "Failed to save combo");
</script>
