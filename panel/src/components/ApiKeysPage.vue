<template>
  <div class="w-full px-4 pt-4 pb-6 sm:px-6 lg:px-8">
    <router-view :keys="keys" :combos="combos" @done="load" />

    <div class="space-y-6">
      <section class="panel overflow-hidden" aria-labelledby="keys-heading">
        <div class="flex items-center gap-3 border-b border-line px-4 py-3">
          <h2 id="keys-heading" class="flex-1 text-base font-semibold">Keys <span class="tabular font-normal text-faint">{{ keys.length }}</span></h2>
          <button class="btn btn-primary btn-sm" type="button" @click="router.push('/api-keys/new')"><i class="icon-[material-symbols--add-rounded]"></i>New key</button>
        </div>
        <div v-if="!loading && keys.length === 0" class="px-6 py-12 text-center">
          <p class="font-medium">No API keys yet</p>
          <p class="mx-auto mt-1 max-w-sm text-sm text-muted">The REST API rejects every request until you create a key.</p>
        </div>
        <div v-else class="overflow-x-auto">
        <table class="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Combo</th>
              <th>Expires</th>
              <th>Last used</th>
              <th class="text-right"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="key in keys" :key="key.id">
              <td>
                <p class="flex items-center gap-2 font-medium">
                  <span class="truncate">{{ key.name }}</span>
                  <span v-if="isExpired(key)" class="badge" data-tone="danger">Expired</span>
                </p>
                <code class="font-mono text-xs text-muted">{{ key.prefix }}…</code>
              </td>
              <td>{{ combos.find((c) => c.id === key.combo_id)?.name ?? "none" }}</td>
              <td class="tabular whitespace-nowrap text-muted">{{ key.expires_at ? fmt(key.expires_at) : "Never" }}</td>
              <td class="tabular whitespace-nowrap text-muted">{{ key.last_used_at ? fmt(key.last_used_at, true) : "Never" }}</td>
              <td>
                <div class="row-actions justify-end">
                  <button class="btn btn-sm btn-icon" type="button" :aria-label="`View ${key.name}`" title="View key" :disabled="busy" @click="router.push(`/api-keys/${key.id}/key`)"><i class="icon-[material-symbols--visibility-outline-rounded]"></i></button>
                  <button class="btn btn-sm btn-icon" type="button" :aria-label="`Edit ${key.name}`" title="Edit" :disabled="busy" @click="router.push(`/api-keys/${key.id}/edit`)"><i class="icon-[material-symbols--edit-outline-rounded]"></i></button>
                  <button class="btn btn-sm btn-icon" type="button" :aria-label="`Regenerate ${key.name}`" title="Regenerate" :disabled="busy" @click="regenerate(key)"><i class="icon-[material-symbols--autorenew-rounded]"></i></button>
                  <button class="btn btn-sm btn-icon btn-danger" type="button" :aria-label="`Delete ${key.name}`" title="Delete" :disabled="busy" @click="remove(key)"><i class="icon-[material-symbols--delete-outline-rounded]"></i></button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import axios from "axios";
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { confirmDialog } from "../confirm";
import { addLog, showToast, useTask } from "../state";

type ApiKey = { id: string; name: string; prefix: string; expires_at: number | null; created_at: number; last_used_at: number | null; combo_id: string | null };

const router = useRouter();
const API = "/panel/api/api-keys";
const { busy, run } = useTask();

const keys = ref<ApiKey[]>([]);
const loading = ref(true);
const combos = ref<{ id: string; name: string; sessions: string[] }[]>([]);

const fmt = (ms: number, time = false) => new Date(ms).toLocaleString(undefined, time ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" });
const isExpired = (key: ApiKey) => key.expires_at !== null && key.expires_at <= Date.now();

const load = async () => {
  await run(async () => {
    const [k, c] = await Promise.all([axios.get(API), axios.get("/panel/api/combos")]);
    keys.value = k.data.keys;
    combos.value = c.data.combos;
  }, "Failed to load API keys");
  loading.value = false;
};

const regenerate = async (key: ApiKey) => {
  if (
    !(await confirmDialog({
      title: `Regenerate “${key.name}”?`,
      message: "The current key stops working immediately. Update every app that uses it with the new key.",
      confirmLabel: "Regenerate",
      danger: true,
    }))
  )
    return;
  return run(async () => {
    await axios.post(`${API}/${key.id}/regenerate`);
    addLog(`API key "${key.name}" regenerated`, "success");
    await load();
    router.push(`/api-keys/${key.id}/key`);
  }, "Failed to regenerate API key");
};

const remove = async (key: ApiKey) => {
  if (!(await confirmDialog({ title: `Delete “${key.name}”?`, message: "Apps using this key lose access immediately. This can't be undone.", confirmLabel: "Delete key", danger: true }))) return;
  return run(async () => {
    await axios.delete(`${API}/${key.id}`);
    showToast(`Deleted "${key.name}"`, "success");
    addLog(`API key "${key.name}" deleted`, "info");
    await load();
  }, "Failed to delete API key");
};

onMounted(load);
</script>
