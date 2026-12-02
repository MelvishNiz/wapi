<template>
  <div class="w-full px-4 pt-4 pb-6 sm:px-6 lg:px-8">
    <router-view :combos="combos" @done="load" />

    <section class="panel overflow-hidden" aria-labelledby="combos-heading">
      <div class="flex items-center gap-3 border-b border-line px-4 py-3">
        <h2 id="combos-heading" class="flex-1 text-base font-semibold">Combos <span class="tabular font-normal text-faint">{{ combos.length }}</span></h2>
        <button class="btn btn-primary btn-sm" type="button" @click="router.push('/combos/new')"><i class="icon-[material-symbols--add-rounded]"></i>New combo</button>
      </div>
      <p v-if="!combos.length" class="px-6 py-12 text-center text-sm text-muted">No combos yet.</p>
      <div v-else class="overflow-x-auto">
        <table class="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Sessions</th>
              <th class="text-right"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="combo in combos" :key="combo.id">
              <td class="font-medium">{{ combo.name }}</td>
              <td>
                <span v-if="!combo.sessions.length" class="text-warn-text">No sessions, sends will fail</span>
                <span v-else class="flex flex-wrap gap-1.5">
                  <span v-for="id in combo.sessions" :key="id" class="badge" :data-tone="sessions.find((s) => s.id === id)?.state === 'READY' ? 'ok' : 'warn'">{{ sessions.find((s) => s.id === id)?.name || id }}</span>
                </span>
              </td>
              <td>
                <div class="row-actions justify-end">
                  <button class="btn btn-sm btn-icon" type="button" :aria-label="`Edit ${combo.name}`" title="Edit" :disabled="busy" @click="router.push(`/combos/${combo.id}/edit`)"><i class="icon-[material-symbols--edit-outline-rounded]"></i></button>
                  <button class="btn btn-sm btn-icon btn-danger" type="button" :aria-label="`Delete ${combo.name}`" title="Delete" :disabled="busy" @click="remove(combo)"><i class="icon-[material-symbols--delete-outline-rounded]"></i></button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import axios from "axios";
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { confirmDialog } from "../confirm";
import { sessions, showToast, useTask } from "../state";

type Combo = { id: string; name: string; sessions: string[] };

const router = useRouter();
const API = "/panel/api/combos";
const { busy, run } = useTask();
const combos = ref<Combo[]>([]);

const load = () =>
  run(async () => {
    combos.value = (await axios.get(API)).data.combos;
  }, "Failed to load combos");

const remove = async (combo: Combo) => {
  if (!(await confirmDialog({ title: `Delete “${combo.name}”?`, message: "Only possible when no API key uses it.", confirmLabel: "Delete", danger: true }))) return;
  return run(async () => {
    await axios.delete(`${API}/${combo.id}`);
    showToast(`Deleted "${combo.name}"`, "success");
    await load();
  }, "Failed to delete combo");
};

onMounted(load);
</script>
