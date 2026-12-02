<template>
  <Modal :title="own ? 'Change password' : `Reset password for “${username}”`" :description="own ? 'You\'ll be signed out everywhere and need to sign in again.' : 'They are signed out everywhere and must sign in with the new password.'" @close="close">
    <form class="mt-5 space-y-4" @submit.prevent="reset">
      <label class="block">
        <span class="label">New password</span>
        <PasswordInput v-model="password" minlength="8" maxlength="256" required autocomplete="off" data-1p-ignore data-lpignore="true" data-bwignore />
        <span class="hint">At least 8 characters.</span>
      </label>
      <div class="flex justify-end gap-2 pt-1">
        <button class="btn" type="button" @click="close">Cancel</button>
        <button class="btn btn-primary" type="submit" :disabled="busy">{{ own ? "Change password" : "Reset password" }}</button>
      </div>
    </form>
  </Modal>
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { addLog, currentUser, showToast, useTask } from "../../state";
import Modal from "../BaseModal.vue";
import PasswordInput from "../PasswordInput.vue";

const route = useRoute();
const router = useRouter();
const { busy, run } = useTask();
const username = computed(() => String(route.params.username));
const own = computed(() => username.value === currentUser.value);
const password = ref("");

const close = () => router.push("/admins");
const reset = () =>
  run(async () => {
    await axios.put(`/panel/api/users/${encodeURIComponent(username.value)}/password`, { password: password.value });
    if (own.value) {
      location.href = "/login"; // own sessions were revoked
      return;
    }
    showToast(`Password reset for "${username.value}"`, "success");
    addLog(`Password reset for "${username.value}"`, "info");
    close();
  }, "Failed to reset password");
</script>
