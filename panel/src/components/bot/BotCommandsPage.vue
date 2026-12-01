<template>
  <div class="w-full space-y-4 px-4 py-6 sm:px-6 lg:px-8">
    <div class="flex flex-wrap items-center gap-2">
      <label class="relative min-w-0 flex-1 sm:max-w-xs">
        <span class="sr-only">Search commands</span>
        <i class="icon-[material-symbols--search-rounded] pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-faint"></i>
        <input v-model="query" type="search" class="field pl-8" placeholder="Search commands">
      </label>
      <span class="tabular text-sm text-muted max-sm:hidden">{{ enabledCount }} of {{ commands.length }} on</span>
      <button class="btn ml-auto" type="button" @click="openAccess">
        <i class="icon-[material-symbols--shield-person-outline-rounded]"></i>
        {{ whitelistCount ? `${whitelistCount} allowed` : "Everyone can run" }}
      </button>
      <button class="btn btn-primary" type="button" @click="openEditor('new')">
        <i class="icon-[material-symbols--add-rounded]"></i>New command
      </button>
    </div>

    <section class="panel overflow-hidden" aria-label="Commands">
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
        <button class="btn btn-primary mt-4" type="button" @click="openEditor('new')">
          <i class="icon-[material-symbols--add-rounded]"></i>Create first command
        </button>
      </div>

      <p v-else-if="filteredCommands.length === 0" class="px-6 py-10 text-center text-sm text-muted">
        No command matches “{{ query }}”.
        <button class="font-medium text-accent underline underline-offset-2" type="button" @click="query = ''">Clear search</button>
      </p>

      <ul v-else class="divide-y divide-line">
        <li v-for="command in filteredCommands" :key="command.id" class="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-sunken">
          <button type="button" class="grid min-w-0 flex-1 gap-1 text-left sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center sm:gap-4" @click="openEditor(command.id)">
            <span class="flex min-w-0 items-center gap-2">
              <span class="truncate font-mono text-sm font-semibold" :class="command.enabled ? 'text-ink' : 'text-faint line-through decoration-1'">{{ command.trigger }}</span>
              <i v-if="command.type === 'webhook'" class="icon-[material-symbols--webhook-rounded] shrink-0 text-muted" :title="`${command.webhookMethod} webhook`"></i>
            </span>
            <span class="flex min-w-0 items-center gap-2 text-sm">
              <span class="truncate" :class="command.enabled ? 'text-muted' : 'text-faint'">{{ summary(command) }}</span>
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
          <button class="btn btn-icon btn-danger" type="button" :aria-label="`Delete ${command.trigger}`" title="Delete" @click="deleteCommand(command)">
            <i class="icon-[material-symbols--delete-outline-rounded]"></i>
          </button>
        </li>
      </ul>
    </section>

    <Modal :open="editorOpen" wide :title="editingCommand ? `Edit ${editingCommand.trigger}` : 'New command'" description="Members type the trigger in any group. The bot answers with your reply." @close="editor?.requestClose()">
      <CommandEditor ref="editor" :key="editorKey" :command="editingCommand" :is-saving="isSavingCommand" @close="closeEditor" @save="saveCommand" />
    </Modal>

    <Modal :open="accessOpen" title="Who can run commands" description="Only these numbers can trigger commands. Leave empty to let everyone in the group use them." @close="accessOpen = false">
      <div class="mt-5">
        <div class="mb-2 flex items-center justify-between gap-2">
          <p class="label mb-0">Allowed numbers <span class="tabular font-normal text-faint">{{ whitelistDraft.length || "" }}</span></p>
          <button class="btn" type="button" @click="openItem(-1)"><i class="icon-[material-symbols--add-rounded]"></i>Add number</button>
        </div>
        <ul v-if="whitelistDraft.length" class="max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line">
          <li v-for="(item, index) in whitelistDraft" :key="item" class="flex items-center gap-2 py-1.5 pr-1.5 pl-3">
            <span class="min-w-0 flex-1 truncate font-mono text-sm">{{ item }}</span>
            <button class="btn btn-icon" type="button" :aria-label="`Edit ${item}`" title="Edit" @click="openItem(index)"><i class="icon-[material-symbols--edit-outline-rounded]"></i></button>
            <button class="btn btn-icon btn-danger" type="button" :aria-label="`Remove ${item}`" title="Remove" @click="whitelistDraft.splice(index, 1)"><i class="icon-[material-symbols--delete-outline-rounded]"></i></button>
          </li>
        </ul>
        <p v-else class="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Empty. Everyone in the group can run commands.</p>
        <div class="mt-5 flex justify-end gap-2">
          <button class="btn" type="button" @click="accessOpen = false">Cancel</button>
          <button class="btn btn-primary" type="button" :disabled="isSavingSettings || !whitelistDirty" @click="saveBotSettings">
            {{ isSavingSettings ? "Saving…" : "Save list" }}
          </button>
        </div>
      </div>

      <!-- Nested inside the access modal's slot so Headless UI treats it as a child dialog -->
      <Modal :open="item.open" :title="item.index < 0 ? 'Add number' : 'Edit number'" @close="item.open = false">
        <form class="mt-5" @submit.prevent="saveItem">
          <label for="whitelist-item" class="label">Phone number or JID</label>
          <input id="whitelist-item" v-model.trim="item.value" class="field font-mono" placeholder="6281234567890" spellcheck="false" autocomplete="off" required>
          <p v-if="itemDuplicate" class="hint text-warn-text">Already in the list.</p>
          <p v-else class="hint">Country code first, no + or spaces. A full JID like <code class="font-mono">…@s.whatsapp.net</code> works too.</p>
          <div class="mt-5 flex justify-end gap-2">
            <button class="btn" type="button" @click="item.open = false">Cancel</button>
            <button class="btn btn-primary" type="submit" :disabled="!itemJid || itemDuplicate">{{ item.index < 0 ? "Add" : "Update" }}</button>
          </div>
        </form>
      </Modal>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, onMounted, reactive, ref } from "vue";
import { confirmDialog } from "../../confirm";
import Modal from "../Modal.vue";
import type { LogLevel, ToastType } from "../../types";
import CommandEditor from "./CommandEditor.vue";
import type { GroupBotCommand, GroupBotCommandPayload } from "./types";

const props = defineProps<{
  addLog: (message: string, level?: LogLevel) => void;
  showToast: (message: string, type?: ToastType) => void;
}>();

const API = `/panel/api/group-bot`;
const commands = ref<GroupBotCommand[]>([]);
const isLoadingCommands = ref(false);
const isSavingCommand = ref(false);
const isSavingSettings = ref(false);
const togglingId = ref("");
const query = ref("");
// "" = closed, "new" = creating, otherwise the command id being edited
const editingId = ref("");
const editorOpen = computed(() => editingId.value !== "");
// Kept after close so the editor doesn't remount (and blank out) during the leave transition
const editorKey = ref("");
const accessOpen = ref(false);
const editingCommand = computed(() => commands.value.find((command) => command.id === editorKey.value) || null);
const enabledCount = computed(() => commands.value.filter((command) => command.enabled).length);
const filteredCommands = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return commands.value;
  return commands.value.filter((command) => [command.trigger, command.description, command.response, command.webhookUrl].some((text) => text?.toLowerCase().includes(q)));
});
const summary = (command: GroupBotCommand) => command.description || (command.type === "webhook" ? command.webhookUrl : command.response.replace(/\s+/g, " "));

const savedWhitelist = ref<string[]>([]);
const whitelistDraft = ref<string[]>([]);
const whitelistCount = computed(() => savedWhitelist.value.length);
const whitelistDirty = computed(() => whitelistDraft.value.join("\n") !== savedWhitelist.value.join("\n"));
const setWhitelist = (list: string[] = []) => {
  savedWhitelist.value = list;
  whitelistDraft.value = [...list];
};
// ponytail: mirrors normalizeAdminJid in services/group-bot.service.ts (jidNormalizedUser), so "+62 81..." and "6281...@s.whatsapp.net" count as one
const normalizeJid = (value: string) => {
  const v = value.trim().toLowerCase();
  if (v.includes("@")) return v.replace(/:\d+@/, "@").replace(/@c\.us$/, "@s.whatsapp.net");
  const phone = v.replace(/\D/g, "");
  return phone ? `${phone}@s.whatsapp.net` : "";
};
// index -1 = adding a new number
const item = reactive({ open: false, index: -1, value: "" });
const itemJid = computed(() => normalizeJid(item.value));
const itemDuplicate = computed(() => whitelistDraft.value.some((entry, index) => index !== item.index && normalizeJid(entry) === itemJid.value));
const openItem = (index: number) => Object.assign(item, { open: true, index, value: whitelistDraft.value[index] ?? "" });
const saveItem = () => {
  if (!itemJid.value || itemDuplicate.value) return;
  if (item.index < 0) whitelistDraft.value.push(itemJid.value);
  else whitelistDraft.value[item.index] = itemJid.value;
  item.open = false;
};

const errorMessage = (error: any, fallback: string) => error.response?.data?.message || (typeof error.response?.data === "string" ? error.response.data : "") || fallback;
const fail = (error: any, fallback: string) => {
  const message = errorMessage(error, fallback);
  props.addLog(message, "error");
  props.showToast(message, "error");
};
const succeed = (message: string) => {
  props.addLog(message, "success");
  props.showToast(message, "success");
};

const loadCommands = async () => {
  isLoadingCommands.value = true;
  try {
    commands.value = (await axios.get(`${API}/commands`)).data.commands || [];
  } catch (error) {
    fail(error, "Failed to load bot commands");
  } finally {
    isLoadingCommands.value = false;
  }
};
const loadBotSettings = async () => {
  try {
    setWhitelist((await axios.get(`${API}/settings`)).data.settings?.adminWhitelist);
  } catch (error) {
    fail(error, "Failed to load bot settings");
  }
};
const saveBotSettings = async () => {
  isSavingSettings.value = true;
  try {
    const response = await axios.put(`${API}/settings`, { adminWhitelist: whitelistDraft.value });
    setWhitelist(response.data.settings?.adminWhitelist);
    accessOpen.value = false;
    succeed(response.data.message);
  } catch (error) {
    fail(error, "Failed to save whitelist");
  } finally {
    isSavingSettings.value = false;
  }
};

const openAccess = () => {
  setWhitelist(savedWhitelist.value);
  accessOpen.value = true;
};
const editor = ref<InstanceType<typeof CommandEditor> | null>(null);
const openEditor = (id: string) => {
  editingId.value = editorKey.value = id === "new" ? `new-${Date.now()}` : id;
};
const closeEditor = () => {
  editingId.value = "";
};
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
});
const saveCommand = async (payload: GroupBotCommandPayload) => {
  const id = editingId.value.startsWith("new") ? "" : editingId.value;
  isSavingCommand.value = true;
  try {
    const response = id ? await axios.put(`${API}/commands/${id}`, payload) : await axios.post(`${API}/commands`, payload);
    succeed(response.data.message);
    closeEditor();
    await loadCommands();
  } catch (error) {
    fail(error, "Failed to save command");
  } finally {
    isSavingCommand.value = false;
  }
};
const toggleCommand = async (command: GroupBotCommand) => {
  const enabled = !command.enabled;
  togglingId.value = command.id;
  command.enabled = enabled;
  try {
    await axios.put(`${API}/commands/${command.id}`, toPayload(command));
    props.addLog(`${command.trigger} ${enabled ? "enabled" : "disabled"}`, "success");
  } catch (error) {
    command.enabled = !enabled;
    fail(error, `Failed to update ${command.trigger}`);
  } finally {
    togglingId.value = "";
  }
};
const deleteCommand = async (command: GroupBotCommand) => {
  if (!(await confirmDialog({ title: `Delete ${command.trigger}?`, message: "Groups stop getting this reply. This can't be undone.", confirmLabel: "Delete command", danger: true }))) return;
  try {
    const response = await axios.delete(`${API}/commands/${command.id}`);
    succeed(response.data.message);
    if (editingId.value === command.id) closeEditor();
    commands.value = commands.value.filter((item) => item.id !== command.id);
  } catch (error) {
    fail(error, "Failed to delete command");
  }
};

onMounted(() => Promise.all([loadCommands(), loadBotSettings()]));
</script>
