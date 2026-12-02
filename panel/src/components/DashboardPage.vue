<template>
  <div class="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <router-link v-for="card in cards" :key="card.label" :to="card.path" class="panel block p-5 hover:border-ink/30">
        <div class="flex items-center gap-2 text-sm text-muted"><i :class="card.icon" class="text-lg" aria-hidden="true"></i>{{ card.label }}</div>
        <p class="tabular mt-2 text-3xl font-semibold tracking-tight">{{ card.value ?? "–" }}</p>
        <p class="mt-1 text-xs text-faint">{{ card.hint ?? "Loading…" }}</p>
      </router-link>
    </div>

    <section class="panel overflow-hidden" aria-labelledby="dash-sessions">
      <div class="flex items-center gap-3 border-b border-line px-4 py-3">
        <h2 id="dash-sessions" class="flex-1 text-base font-semibold">Sessions</h2>
        <router-link class="btn btn-sm" to="/sessions">Manage<i class="icon-[material-symbols--arrow-forward-rounded]"></i></router-link>
      </div>
      <p v-if="!sessions.length" class="px-4 py-6 text-sm text-muted">No sessions yet.</p>
      <ul v-else class="grid divide-line sm:grid-cols-2 xl:grid-cols-3">
        <li v-for="s in sessions" :key="s.id" class="border-b border-line last:border-b-0 sm:border-r">
          <router-link :to="`/sessions/${encodeURIComponent(s.id)}`" class="flex items-center gap-3 px-4 py-3 hover:bg-sunken">
            <span class="status-icon size-9 rounded-lg" :data-tone="sessionStatus(s, online).tone"><i :class="sessionStatus(s, online).icon" class="text-lg" aria-hidden="true"></i></span>
            <span class="min-w-0 flex-1">
              <span class="block truncate font-medium">{{ s.name || s.id }}</span>
              <span class="tabular block truncate text-xs text-muted">{{ phoneOf(s) ? `+${phoneOf(s)}` : "not linked" }}</span>
            </span>
            <span class="badge" :data-tone="sessionStatus(s, online).tone">{{ sessionStatus(s, online).label }}</span>
          </router-link>
        </li>
      </ul>
    </section>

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
import { phoneOf, sessionStatus } from "../session";
import { online, sessions } from "../state";

type Stats = {
  uptime: number;
  memory: number;
  versions: { wapi: string; baileys: string; bun: string };
  commands: { total: number; enabled: number; webhook: number };
  keys: { total: number; expired: number; recent: { name: string; last_used_at: number }[] };
  admins: number;
};

const stats = ref<Stats | null>(null);

const cards = computed(() => {
  const s = stats.value;
  return [
    {
      label: "Sessions",
      icon: "icon-[material-symbols--devices-rounded]",
      path: "/sessions",
      value: `${sessions.value.filter((x) => x.state === "READY").length}/${sessions.value.length}`,
      hint: "connected",
    },
    {
      label: "Bot commands",
      icon: "icon-[material-symbols--smart-toy-outline-rounded]",
      path: "/sessions",
      value: s?.commands.total,
      hint: s && `${s.commands.enabled} enabled · ${s.commands.webhook} webhook, all sessions`,
    },
    { label: "API keys", icon: "icon-[material-symbols--key-outline-rounded]", path: "/api-keys", value: s?.keys.total, hint: s && `${s.keys.expired} expired` },
    { label: "Admins", icon: "icon-[material-symbols--group-outline-rounded]", path: "/admins", value: s?.admins, hint: s && "Full panel access" },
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
