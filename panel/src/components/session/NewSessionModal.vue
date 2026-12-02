<template>
  <Modal title="New session" description="One session per WhatsApp number. You link the device right after." @close="close">
    <form class="mt-5 space-y-4" @submit.prevent="addSession">
      <label class="block">
        <span class="label">Session id</span>
        <input v-model.trim="id" class="field mt-1 font-mono" placeholder="e.g. sales-1" maxlength="32" pattern="[a-zA-Z0-9_\-]+" required autocomplete="off">
        <span class="hint">Letters, digits, - and _. Can't be changed later.</span>
      </label>
      <div class="flex justify-end gap-2 pt-1">
        <button class="btn" type="button" @click="close">Cancel</button>
        <button class="btn btn-primary" type="submit" :disabled="busy !== ''">Create session</button>
      </div>
    </form>
  </Modal>
</template>

<script setup lang="ts">
import axios from "axios";
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useSessionRun } from "../../session";
import Modal from "../BaseModal.vue";

const router = useRouter();
const { busy, run } = useSessionRun();
const id = ref("");

const close = () => router.push("/sessions");
const addSession = async () => {
  const sid = id.value;
  if (await run("add", sid, "Creating session", "Failed to create session", () => axios.post("/panel/api/sessions", { id: sid }))) router.push(`/sessions/${encodeURIComponent(sid)}`); // straight to linking
};
</script>
