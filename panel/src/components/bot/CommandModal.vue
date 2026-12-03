<template>
  <Modal v-if="ready" wide :title="command ? `Edit ${command.trigger}` : 'New command'" description="Members type the trigger in a group. The bot answers with your reply. /help lists the commands a group can use." @close="editor?.requestClose()">
    <CommandEditor ref="editor" :command="command" :is-saving="saving" @close="close" @save="save" />
  </Modal>
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { addLog, notifyFail, showToast } from "../../state";
import Modal from "../BaseModal.vue";
import CommandEditor from "./CommandEditor.vue";
import type { GroupBotCommand, GroupBotCommandPayload } from "./types";

const props = defineProps<{ commands: GroupBotCommand[] }>();
const emit = defineEmits<{ savedCommand: [] }>();

const route = useRoute();
const router = useRouter();
const editor = ref<InstanceType<typeof CommandEditor> | null>(null);
const saving = ref(false);
const sid = computed(() => String(route.params.sid));
const id = computed(() => (route.params.cid ? String(route.params.cid) : ""));
const command = computed(() => props.commands.find((c) => c.id === id.value) ?? null);
// Edit route waits for the list: the editor loads its command once on mount
const ready = computed(() => !id.value || !!command.value);

const close = () => router.push(`/sessions/${encodeURIComponent(sid.value)}/chat-bot`);
const save = async (payload: GroupBotCommandPayload) => {
  const api = `/panel/api/sessions/${encodeURIComponent(sid.value)}/group-bot/commands`;
  saving.value = true;
  try {
    const response = id.value ? await axios.put(`${api}/${id.value}`, payload) : await axios.post(api, payload);
    addLog(response.data.message, "success");
    showToast(response.data.message, "success");
    emit("savedCommand");
    close();
  } catch (error) {
    notifyFail(error, "Failed to save command");
  } finally {
    saving.value = false;
  }
};
</script>
