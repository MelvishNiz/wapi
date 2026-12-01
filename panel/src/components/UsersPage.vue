<template>
  <div class="w-full px-4 py-6 sm:px-6 lg:px-8">
    <Modal :open="formOpen" title="New admin" description="Every admin has full access to the panel." @close="formOpen = false">
      <form class="mt-5 space-y-4" @submit.prevent="create">
        <label class="block">
          <span class="label">Username</span>
          <input v-model="username" class="field mt-1" minlength="3" maxlength="64" required autocomplete="off">
        </label>
        <label class="block">
          <span class="label">Password</span>
          <input v-model="password" type="password" class="field mt-1" minlength="8" maxlength="256" required autocomplete="new-password">
          <span class="hint">At least 8 characters.</span>
        </label>
        <div class="flex justify-end gap-2 pt-1">
          <button class="btn" type="button" @click="formOpen = false">Cancel</button>
          <button class="btn btn-primary" type="submit" :disabled="busy">Create admin</button>
        </div>
      </form>
    </Modal>

    <Modal :open="!!resetFor" :title="`Reset password for “${resetFor?.username}”`" description="They are signed out everywhere and must sign in with the new password." @close="resetFor = null">
      <form class="mt-5 space-y-4" @submit.prevent="reset">
        <label class="block">
          <span class="label">New password</span>
          <input v-model="password" type="password" class="field mt-1" minlength="8" maxlength="256" required autocomplete="new-password">
        </label>
        <div class="flex justify-end gap-2 pt-1">
          <button class="btn" type="button" @click="resetFor = null">Cancel</button>
          <button class="btn btn-primary" type="submit" :disabled="busy">Reset password</button>
        </div>
      </form>
    </Modal>

    <section class="panel" aria-labelledby="users-heading">
      <div class="flex items-center gap-3 border-b border-line px-4 py-3">
        <h2 id="users-heading" class="flex-1 text-base font-semibold">Admins <span class="tabular font-normal text-faint">{{ users.length }}</span></h2>
        <button class="btn btn-primary btn-sm" type="button" @click="open"><i class="icon-[material-symbols--add-rounded]"></i>New admin</button>
      </div>
      <ul class="divide-y divide-line">
        <li v-for="u in users" :key="u.id" class="flex items-center gap-3 px-4 py-3">
          <span class="grid size-8 shrink-0 place-items-center rounded-full bg-sunken text-sm font-semibold uppercase text-muted">{{ u.username[0] }}</span>
          <p class="min-w-0 flex-1 truncate font-medium">
            {{ u.username }} <span v-if="u.id === me" class="badge ml-1" data-tone="ok">You</span>
          </p>
          <button class="btn btn-sm" type="button" :disabled="busy" @click="openReset(u)"><i class="icon-[material-symbols--lock-reset-rounded]"></i>Reset password</button>
          <button v-if="u.id !== me" class="btn btn-icon btn-danger" type="button" :aria-label="`Delete ${u.username}`" title="Delete" :disabled="busy" @click="remove(u)">
            <i class="icon-[material-symbols--delete-outline-rounded]"></i>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import axios from "axios";
import { onMounted, ref } from "vue";
import { confirmDialog } from "../confirm";
import type { LogLevel, ToastType } from "../types";
import Modal from "./Modal.vue";

type User = { id: number; username: string };

const props = defineProps<{ addLog: (message: string, level?: LogLevel) => void; showToast: (message: string, type?: ToastType) => void }>();
const API = "/panel/api/users";

const users = ref<User[]>([]);
const me = ref(0);
const busy = ref(false);
const formOpen = ref(false);
const resetFor = ref<User | null>(null);
const username = ref("");
const password = ref("");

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

const load = () =>
  run(async () => {
    ({ users: users.value, me: me.value } = (await axios.get(API)).data);
  }, "Failed to load admins");

const open = () => {
  username.value = password.value = "";
  formOpen.value = true;
};
const openReset = (u: User) => {
  password.value = "";
  resetFor.value = u;
};

const create = () =>
  run(async () => {
    await axios.post(API, { username: username.value.trim(), password: password.value });
    props.showToast(`Admin "${username.value.trim()}" created`, "success");
    props.addLog(`Admin "${username.value.trim()}" created`, "success");
    formOpen.value = false;
    await load();
  }, "Failed to create admin");

const reset = () =>
  run(async () => {
    const u = resetFor.value;
    if (!u) return;
    await axios.put(`${API}/${encodeURIComponent(u.username)}/password`, { password: password.value });
    if (u.id === me.value) {
      location.href = "/login"; // own sessions were revoked
      return;
    }
    props.showToast(`Password reset for "${u.username}"`, "success");
    props.addLog(`Password reset for "${u.username}"`, "info");
    resetFor.value = null;
  }, "Failed to reset password");

const remove = async (u: User) => {
  if (!(await confirmDialog({ title: `Delete “${u.username}”?`, message: "They lose panel access immediately. This can't be undone.", confirmLabel: "Delete admin", danger: true }))) return;
  return run(async () => {
    await axios.delete(`${API}/${u.id}`);
    props.showToast(`Deleted "${u.username}"`, "success");
    props.addLog(`Admin "${u.username}" deleted`, "info");
    await load();
  }, "Failed to delete admin");
};

onMounted(load);
</script>
