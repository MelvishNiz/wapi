<template>
  <Modal title="New admin" description="Every admin has full access to the panel." @close="close">
    <form class="mt-5 space-y-4" @submit.prevent="create">
      <label class="block">
        <span class="label">Username</span>
        <input v-model="username" class="field mt-1" minlength="3" maxlength="64" required autocomplete="off" spellcheck="false" data-1p-ignore data-lpignore="true" data-bwignore>
      </label>
      <label class="block">
        <span class="label">Password</span>
        <PasswordInput v-model="password" minlength="8" maxlength="256" required autocomplete="off" data-1p-ignore data-lpignore="true" data-bwignore />
        <span class="hint">At least 8 characters.</span>
      </label>
      <div class="flex justify-end gap-2 pt-1">
        <button class="btn" type="button" @click="close">Cancel</button>
        <button class="btn btn-primary" type="submit" :disabled="busy">Create admin</button>
      </div>
    </form>
  </Modal>
</template>

<script setup lang="ts">
import axios from "axios";
import { ref } from "vue";
import { useRouter } from "vue-router";
import { addLog, showToast, useTask } from "../../state";
import Modal from "../BaseModal.vue";
import PasswordInput from "../PasswordInput.vue";

const emit = defineEmits<{ done: [] }>();
const router = useRouter();
const { busy, run } = useTask();
const username = ref("");
const password = ref("");

const close = () => router.push("/admins");
const create = () =>
  run(async () => {
    await axios.post("/panel/api/users", { username: username.value.trim(), password: password.value });
    showToast(`Admin "${username.value.trim()}" created`, "success");
    addLog(`Admin "${username.value.trim()}" created`, "success");
    emit("done");
    close();
  }, "Failed to create admin");
</script>
