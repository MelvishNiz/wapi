<template>
  <Modal wide :title="`Chat bot · ${sid}`" description="Commands this session answers in its WhatsApp groups." @close="confirmState.open || router.push('/sessions')">
    <div class="mt-4 flex flex-wrap items-center gap-2">
      <label class="relative min-w-0 flex-1 sm:max-w-xs">
        <span class="sr-only">Search commands</span>
        <i class="icon-[material-symbols--search-rounded] pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-faint"></i>
        <input v-model="query" type="search" class="field pl-8" placeholder="Search commands">
      </label>
      <span class="tabular text-sm text-muted max-sm:hidden">{{ enabledCount }} of {{ commands.length }} on</span>
      <router-link class="btn ml-auto" :to="`${base}/access`">
        <i class="icon-[material-symbols--shield-person-outline-rounded]"></i>
        {{ whitelistCount ? `${whitelistCount} allowed` : "Everyone can run" }}
      </router-link>
      <router-link class="btn btn-primary" :to="`${base}/commands/new`">
        <i class="icon-[material-symbols--add-rounded]"></i>New command
      </router-link>
    </div>

    <section class="mt-4 overflow-hidden rounded-lg border border-line" aria-label="Commands">
      <ul v-if="isLoadingCommands && commands.length === 0" class="divide-y divide-line" aria-label="Loading commands">
        <li v-for="n in 4" :key="n" class="flex animate-pulse items-center gap-4 px-4 py-4">
          <span class="h-4 w-24 rounded bg-sunken"></span>
          <span class="h-3 flex-1 rounded bg-sunken"></span>
          <span class="h-5 w-9 rounded-full bg-sunken"></span>
        </li>
      </ul>

      <div v-else-if="commands.length === 0" class="px-6 py-12 text-center">
        <p class="font-medium">No commands yet</p>
        <p class="mx-auto mt-1 max-w-sm text-sm text-muted">Create one like <code class="font-mono text-ink">/info</code> that replies with the group name and member count. Members type it in any group to trigger it.</p>
        <router-link class="btn btn-primary mt-4" :to="`${base}/commands/new`">
          <i class="icon-[material-symbols--add-rounded]"></i>Create first command
        </router-link>
      </div>

      <p v-else-if="filteredCommands.length === 0" class="px-6 py-10 text-center text-sm text-muted">
        No command matches “{{ query }}”.
        <button class="font-medium text-accent underline underline-offset-2" type="button" @click="query = ''">Clear search</button>
      </p>

      <ul v-else class="divide-y divide-line">
        <li v-for="command in filteredCommands" :key="command.id" class="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-sunken">
          <button type="button" class="grid min-w-0 flex-1 gap-1 text-left sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center sm:gap-4" @click="router.push(`${base}/commands/${command.id}`)">
            <span class="flex min-w-0 items-center gap-2">
              <span class="truncate font-mono text-sm font-semibold" :class="command.enabled ? 'text-ink' : 'text-faint line-through decoration-1'">{{ command.trigger }}</span>
              <i v-if="command.type === 'webhook'" class="icon-[material-symbols--webhook-rounded] shrink-0 text-muted" :title="`${command.webhookMethod} webhook`"></i>
            </span>
            <span class="flex min-w-0 items-center gap-2 text-sm">
              <span class="truncate" :class="command.enabled ? 'text-muted' : 'text-faint'">{{ summary(command) }}</span>
              <span v-if="command.groups.length" class="shrink-0 rounded border border-line px-1.5 text-xs text-muted">{{ command.groups.length }} {{ command.groups.length === 1 ? "group" : "groups" }}</span>
              <span v-if="command.exactMatch" class="shrink-0 rounded border border-line px-1.5 text-xs text-muted">Exact</span>
              <span v-if="command.type === 'webhook' && !command.webhookReply" class="shrink-0 rounded bg-warn-soft px-1.5 text-xs text-warn-text">No reply</span>
            </span>
          </button>
          <input
            type="checkbox"
            role="switch"
            class="switch"
            :checked="command.enabled"
            :disabled="togglingId === command.id"
            :aria-label="`${command.enabled ? 'Disable' : 'Enable'} ${command.trigger}`"
            @change="toggleCommand(command)"
          >
          <button class="btn btn-sm btn-icon btn-danger" type="button" :aria-label="`Delete ${command.trigger}`" title="Delete" @click="deleteCommand(command)">
            <i class="icon-[material-symbols--delete-outline-rounded]"></i>
          </button>
        </li>
      </ul>
    </section>

    <!-- Inside the dialog so nested modals stack on top of it -->
    <router-view :commands="commands" :whitelist="savedWhitelist" @saved-command="loadCommands" @saved-whitelist="savedWhitelist = $event" />
  </Modal>
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { confirmDialog, confirmState } from "../../confirm";
import { addLog, notifyFail, showToast } from "../../state";
import Modal from "../BaseModal.vue";
import type { GroupBotCommand, GroupBotCommandPayload } from "./types";

const route = useRoute();
const router = useRouter();
const sid = computed(() => String(route.params.sid));
const base = computed(() => `/sessions/${encodeURIComponent(sid.value)}/chat-bot`);
const API = computed(() => `/panel/api/sessions/${encodeURIComponent(sid.value)}/group-bot`);

const commands = ref<GroupBotCommand[]>([]);
const isLoadingCommands = ref(false);
const togglingId = ref("");
const query = ref("");
const savedWhitelist = ref<string[]>([]);
const whitelistCount = computed(() => savedWhitelist.value.length);
const enabledCount = computed(() => commands.value.filter((command) => command.enabled).length);
const filteredCommands = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return commands.value;
  return commands.value.filter((command) => [command.trigger, command.description, command.response, command.webhookUrl].some((text) => text?.toLowerCase().includes(q)));
});
const summary = (command: GroupBotCommand) => command.description || (command.type === "webhook" ? command.webhookUrl : command.response.replace(/\s+/g, " "));

const loadCommands = async () => {
  isLoadingCommands.value = true;
  try {
    commands.value = (await axios.get(`${API.value}/commands`)).data.commands || [];
  } catch (error) {
    notifyFail(error, "Failed to load bot commands");
  } finally {
    isLoadingCommands.value = false;
  }
};
const loadBotSettings = async () => {
  try {
    savedWhitelist.value = (await axios.get(`${API.value}/settings`)).data.settings?.adminWhitelist ?? [];
  } catch (error) {
    notifyFail(error, "Failed to load bot settings");
  }
};
// The page is reused across :sid changes, so reload instead of remounting
watch(
  sid,
  () => {
    commands.value = [];
    savedWhitelist.value = [];
    loadCommands();
    loadBotSettings();
  },
  { immediate: true },
);

const toPayload = (command: GroupBotCommand): GroupBotCommandPayload => ({
  trigger: command.trigger,
  type: command.type,
  response: command.response,
  description: command.description,
  webhookUrl: command.webhookUrl,
  webhookMethod: command.webhookMethod,
  webhookBody: command.webhookBody,
  webhookQuery: command.webhookQuery.map(({ key, value, enabled }) => ({ key, value, enabled })),
  webhookReply: command.webhookReply,
  enabled: command.enabled,
  exactMatch: command.exactMatch,
  groups: command.groups,
});
const toggleCommand = async (command: GroupBotCommand) => {
  const enabled = !command.enabled;
  togglingId.value = command.id;
  command.enabled = enabled;
  try {
    await axios.put(`${API.value}/commands/${command.id}`, toPayload(command));
    addLog(`${command.trigger} ${enabled ? "enabled" : "disabled"}`, "success");
  } catch (error) {
    command.enabled = !enabled;
    notifyFail(error, `Failed to update ${command.trigger}`);
  } finally {
    togglingId.value = "";
  }
};
const deleteCommand = async (command: GroupBotCommand) => {
  if (!(await confirmDialog({ title: `Delete ${command.trigger}?`, message: "Groups stop getting this reply. This can't be undone.", confirmLabel: "Delete command", danger: true }))) return;
  try {
    const response = await axios.delete(`${API.value}/commands/${command.id}`);
    addLog(response.data.message, "success");
    showToast(response.data.message, "success");
    commands.value = commands.value.filter((item) => item.id !== command.id);
  } catch (error) {
    notifyFail(error, "Failed to delete command");
  }
};
</script>
