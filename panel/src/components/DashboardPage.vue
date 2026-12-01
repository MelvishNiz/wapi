<template>
  <div class="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <a v-for="card in cards" :key="card.label" :href="card.path" class="panel block p-5 hover:border-ink/30" @click.prevent="go(card.path)">
        <div class="flex items-center gap-2 text-sm text-muted"><i :class="card.icon" class="text-lg" aria-hidden="true"></i>{{ card.label }}</div>
        <p class="tabular mt-2 text-3xl font-semibold tracking-tight">{{ stats ? card.value : "–" }}</p>
        <p class="mt-1 text-xs text-faint">{{ stats ? card.hint : "Loading…" }}</p>
      </a>
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
      <section class="panel" aria-labelledby="recent-keys">
        <h2 id="recent-keys" class="border-b border-line px-4 py-3 text-base font-semibold">Recent API usage</h2>
        <ul v-if="stats?.keys.recent.length" class="divide-y divide-line">
          <li v-for="key in stats.keys.recent" :key="key.name" class="flex justify-between gap-3 px-4 py-3 text-sm">
            <span class="truncate font-medium">{{ key.name }}</span>
            <span class="tabular shrink-0 text-muted">{{ ago(key.last_used_at) }}</span>
          </li>
        </ul>
        <p v-else class="px-4 py-6 text-sm text-muted">No API key has been used yet.</p>
      </section>

      <section class="panel" aria-labelledby="server-info">
        <h2 id="server-info" class="border-b border-line px-4 py-3 text-base font-semibold">Server</h2>
        <dl class="divide-y divide-line text-sm">
          <div v-for="row in server" :key="row[0]" class="flex justify-between gap-3 px-4 py-3">
            <dt class="text-muted">{{ row[0] }}</dt>
            <dd class="tabular font-medium">{{ row[1] }}</dd>
          </div>
        </dl>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import type { SessionData, SessionStatus } from "../types";

type Stats = {
  uptime: number;
  memory: number;
  versions: { wapi: string; baileys: string; bun: string };
  commands: { total: number; enabled: number; webhook: number };
  keys: { total: number; expired: number; recent: { name: string; last_used_at: number }[] };
  admins: number;
};

const props = defineProps<{ data: SessionData; status: SessionStatus; go: (path: string) => void }>();
const stats = ref<Stats | null>(null);

const cards = computed(() => {
  const s = stats.value;
  return [
    { label: "Session", icon: "icon-[material-symbols--devices-rounded]", path: "/session", value: props.status.label, hint: `state ${props.data.state}` },
    {
      label: "Bot commands",
      icon: "icon-[material-symbols--smart-toy-outline-rounded]",
      path: "/chat-bot",
      value: s?.commands.total,
      hint: `${s?.commands.enabled} enabled · ${s?.commands.webhook} webhook`,
    },
    { label: "API keys", icon: "icon-[material-symbols--key-outline-rounded]", path: "/api-keys", value: s?.keys.total, hint: `${s?.keys.expired} expired` },
    { label: "Admins", icon: "icon-[material-symbols--group-outline-rounded]", path: "/admins", value: s?.admins, hint: "Full panel access" },
  ];
});

const duration = (sec: number) => {
  const d = Math.floor(sec / 86400),
    h = Math.floor((sec % 86400) / 3600),
    m = Math.floor((sec % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
};
const ago = (ms: number) => `${duration(Math.max(60, (Date.now() - ms) / 1000))} ago`;
const server = computed(() =>
  stats.value
    ? [
        ["Uptime", duration(stats.value.uptime)],
        ["Memory (RSS)", `${(stats.value.memory / 1048576).toFixed(0)} MB`],
        ["WAPI", stats.value.versions.wapi],
        ["Baileys", stats.value.versions.baileys],
        ["Bun", stats.value.versions.bun],
      ]
    : [],
);

const load = () =>
  axios
    .get("/panel/api/dashboard")
    .then(({ data }) => {
      stats.value = data;
    })
    .catch(() => {});
// ponytail: 30s poll; push via SSE if it needs to be live
let timer: ReturnType<typeof setInterval>;
onMounted(() => {
  load();
  timer = setInterval(load, 30_000);
});
onBeforeUnmount(() => clearInterval(timer));
</script>
