<template>
  <Modal v-if="plain" :title="`API key “${name}”`" description="Send it in the access_token header. Keep it secret." @close="close">
    <div class="mt-5 flex gap-2">
      <input class="field font-mono" :value="plain" readonly aria-label="API key" @focus="($event.target as HTMLInputElement).select()">
      <button class="btn" type="button" @click="copy"><i class="icon-[material-symbols--content-copy-rounded]"></i>Copy</button>
    </div>
    <div class="mt-5 flex justify-end">
      <button class="btn btn-primary" type="button" @click="close">Done</button>
    </div>
  </Modal>
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { showToast, useTask } from "../../state";
import Modal from "../BaseModal.vue";

const props = defineProps<{ keys: { id: string; name: string }[] }>();

const route = useRoute();
const router = useRouter();
const { run } = useTask();
const plain = ref("");
const name = computed(() => props.keys.find((k) => k.id === route.params.id)?.name ?? "");

const close = () => router.push("/api-keys");
const copy = async () => {
  try {
    await navigator.clipboard.writeText(plain.value);
    showToast("Copied", "success");
  } catch {
    showToast("Copy failed, select the key and copy it manually", "warning");
  }
};

onMounted(async () => {
  const key = await run(async () => (await axios.get(`/panel/api/api-keys/${route.params.id}/key`)).data.key as string | null, "Failed to load API key");
  if (key) plain.value = key;
  else {
    if (key === null) showToast("This key was created before keys were viewable. Regenerate it to view.", "warning");
    close();
  }
});
</script>
