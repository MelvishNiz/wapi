<template>
  <div class="w-full px-4 pt-4 pb-6 sm:px-6 lg:px-8">
    <router-view @done="load" />

    <section class="panel" aria-labelledby="users-heading">
      <div class="flex items-center gap-3 border-b border-line px-4 py-3">
        <h2 id="users-heading" class="flex-1 text-base font-semibold">Admins <span class="tabular font-normal text-faint">{{ users.length }}</span></h2>
        <button class="btn btn-primary btn-sm" type="button" @click="router.push('/admins/new')"><i class="icon-[material-symbols--add-rounded]"></i>New admin</button>
      </div>
      <ul class="divide-y divide-line">
        <li v-for="u in users" :key="u.id" class="flex items-center gap-3 px-4 py-3">
          <span class="grid size-8 shrink-0 place-items-center rounded-full bg-sunken text-sm font-semibold uppercase text-muted">{{ u.username[0] }}</span>
          <p class="min-w-0 flex-1 truncate font-medium">
            {{ u.username }} <span v-if="u.id === me" class="badge ml-1" data-tone="ok">You</span>
          </p>
          <div class="row-actions">
            <button class="btn btn-sm btn-icon" type="button" :aria-label="`Reset password for ${u.username}`" title="Reset password" :disabled="busy" @click="router.push(`/admins/${encodeURIComponent(u.username)}/reset`)"><i class="icon-[material-symbols--lock-reset-rounded]"></i></button>
            <button class="btn btn-sm btn-icon btn-danger" type="button" :aria-label="`Delete ${u.username}`" title="Delete" :disabled="busy || u.id === me" @click="remove(u)">
              <i class="icon-[material-symbols--delete-outline-rounded]"></i>
            </button>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import axios from "axios";
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { confirmDialog } from "../confirm";
import { addLog, showToast, useTask } from "../state";

type User = { id: number; username: string };

const router = useRouter();
const API = "/panel/api/users";
const { busy, run } = useTask();

const users = ref<User[]>([]);
const me = ref(0);

const load = () =>
  run(async () => {
    ({ users: users.value, me: me.value } = (await axios.get(API)).data);
  }, "Failed to load admins");

const remove = async (u: User) => {
  if (!(await confirmDialog({ title: `Delete “${u.username}”?`, message: "They lose panel access immediately. This can't be undone.", confirmLabel: "Delete admin", danger: true }))) return;
  return run(async () => {
    await axios.delete(`${API}/${u.id}`);
    showToast(`Deleted "${u.username}"`, "success");
    addLog(`Admin "${u.username}" deleted`, "info");
    await load();
  }, "Failed to delete admin");
};

onMounted(load);
</script>
