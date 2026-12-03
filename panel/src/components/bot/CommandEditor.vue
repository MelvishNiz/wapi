<template>
  <form class="mt-5" @submit.prevent="submit" @keydown.ctrl.enter.prevent="saveShortcut" @keydown.meta.enter.prevent="saveShortcut">
    <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div class="min-w-0 space-y-5">
          <div>
            <label for="cmd-trigger" class="label">Trigger</label>
            <input id="cmd-trigger" v-model.trim="form.trigger" class="field font-mono" placeholder="/report {date}" maxlength="64" required spellcheck="false" autocomplete="off">
            <p class="hint">Starts with <code class="font-mono">/</code>. Add named params like <code class="font-mono">{date}</code> to capture words after it.</p>
          </div>

          <div>
            <label for="cmd-description" class="label">Description <span class="font-normal text-faint">optional</span></label>
            <input id="cmd-description" v-model.trim="form.description" class="field" placeholder="Daily sales report for a date" maxlength="160">
          </div>

          <fieldset>
            <legend class="label">Reply with</legend>
            <div class="grid grid-cols-2 gap-2">
              <label v-for="option in typeOptions" :key="option.value" class="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors" :class="form.type === option.value ? 'border-accent bg-accent-soft' : 'border-line-strong hover:border-faint'">
                <input v-model="form.type" type="radio" name="cmd-type" :value="option.value" class="check mt-0.5">
                <span>
                  <span class="block text-sm font-medium">{{ option.label }}</span>
                  <span class="block text-xs text-muted">{{ option.hint }}</span>
                </span>
              </label>
            </div>
          </fieldset>

          <div v-if="form.type === 'webhook'" class="space-y-4">
            <div>
              <label for="cmd-url" class="label">Webhook URL</label>
              <div class="flex gap-2">
                <select v-model="form.webhookMethod" class="field w-28 shrink-0 font-mono" aria-label="HTTP method">
                  <option value="POST">POST</option>
                  <option value="GET">GET</option>
                </select>
                <input id="cmd-url" v-model.trim="form.webhookUrl" class="field font-mono" type="url" placeholder="https://n8n.example.com/webhook/report" required>
              </div>
            </div>

            <div v-if="form.webhookMethod === 'POST'" class="overflow-hidden rounded-lg border border-line-strong">
              <div class="flex flex-wrap items-center gap-2 border-b border-line bg-sunken px-3 py-2">
                <span class="text-sm font-medium">JSON body</span>
                <span class="flex items-center gap-1 text-xs" :class="jsonBodyError ? 'text-danger-text' : 'text-muted'" aria-live="polite">
                  <i :class="jsonBodyError ? 'icon-[material-symbols--error-rounded]' : 'icon-[material-symbols--check-circle-rounded] text-accent'"></i>
                  {{ jsonBodyError || (form.webhookBody.trim() ? "Valid JSON" : "Empty: sends the default payload") }}
                </span>
                <span class="ml-auto flex gap-1">
                  <button class="btn btn-sm" type="button" title="Format (Ctrl/Cmd+Shift+F)" :disabled="!!jsonBodyError" @click="formatWebhookBody">Format</button>
                  <button class="btn btn-sm" type="button" title="Minify (Ctrl/Cmd+Shift+M)" :disabled="!!jsonBodyError" @click="minifyWebhookBody">Minify</button>
                </span>
              </div>
              <div class="json-editor bg-surface">
                <pre class="json-lines" aria-hidden="true">{{ webhookBodyLineNumbers }}</pre>
                <textarea
                  v-model="form.webhookBody"
                  class="json-code"
                  aria-label="JSON body"
                  placeholder='{"date":"{param_1}","message":"{text}","sender":"{sender}"}'
                  maxlength="8000"
                  spellcheck="false"
                  @focus="setActiveTemplateTarget('body')"
                  @beforeinput="recordJsonUndoSnapshot"
                  @input="updateVariableAutocomplete(form.webhookBody)"
                  @keydown="handleJsonEditorKeydown"
                ></textarea>
              </div>
            </div>

            <div v-else class="rounded-lg border border-line-strong">
              <div class="flex items-center gap-2 border-b border-line bg-sunken px-3 py-2">
                <span class="text-sm font-medium">Query params</span>
                <button class="btn btn-sm ml-auto" type="button" @click="addWebhookQueryParam">
                  <i class="icon-[material-symbols--add-rounded]"></i>Add
                </button>
              </div>
              <div class="space-y-2 p-3">
                <div v-for="(param, index) in form.webhookQuery" :key="param.id" class="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2">
                  <input v-model="param.enabled" type="checkbox" class="check" :aria-label="`Send param ${index + 1}`">
                  <input
                    v-model.trim="param.key"
                    class="field font-mono"
                    placeholder="date"
                    :aria-label="`Param ${index + 1} name`"
                    @focus="setActiveTemplateTarget('query', index, 'key')"
                    @input="updateVariableAutocomplete(param.key)"
                    @keydown="handleTemplateEditorKeydown($event, 'query', index, 'key')"
                  >
                  <input
                    v-model.trim="param.value"
                    class="field font-mono"
                    placeholder="{date}"
                    :aria-label="`Param ${index + 1} value`"
                    @focus="setActiveTemplateTarget('query', index, 'value')"
                    @input="updateVariableAutocomplete(param.value)"
                    @keydown="handleTemplateEditorKeydown($event, 'query', index, 'value')"
                  >
                  <button class="btn btn-icon btn-danger" type="button" title="Remove param" :aria-label="`Remove param ${index + 1}`" @click="removeWebhookQueryParam(index)">
                    <i class="icon-[material-symbols--remove-rounded]"></i>
                  </button>
                </div>
                <p v-if="form.webhookQuery.length === 0" class="text-sm text-muted">No params: sends <code class="font-mono">command</code>, <code class="font-mono">param_text</code>, <code class="font-mono">group_id</code>, <code class="font-mono">sender</code> and friends by default.</p>
              </div>
            </div>

            <label class="flex items-center justify-between gap-3 text-sm">
              <span>
                <span class="block font-medium">Reply in WhatsApp</span>
                <span class="block text-xs text-muted">Send the webhook's response text, or the fallback below.</span>
              </span>
              <input v-model="form.webhookReply" type="checkbox" role="switch" class="switch">
            </label>
          </div>

          <div v-show="showResponseInput">
            <label for="cmd-response" class="label">{{ form.type === "webhook" ? "Fallback reply" : "Reply text" }}</label>
            <div class="relative">
              <textarea
                id="cmd-response"
                v-model="form.response"
                class="field min-h-32 resize-y"
                :placeholder="form.type === 'webhook' ? 'Used when the webhook returns no text' : 'Hi {sender}, the report for {date} is being prepared.'"
                maxlength="4000"
                :required="form.type === 'text'"
                :disabled="form.type === 'webhook' && !form.webhookReply"
                @focus="setActiveTemplateTarget('response')"
                @input="updateVariableAutocomplete(form.response)"
                @keydown="handleTemplateEditorKeydown($event, 'response')"
              ></textarea>
              <div v-if="showVariableAutocomplete && activeTemplateTarget.type === 'response'" class="variable-menu" role="listbox">
                <button v-for="variable in filteredCommandVariables" :key="variable" class="variable-menu-item" type="button" role="option" @mousedown.prevent="applyAutocompleteVariable(variable)">
                  {{ variable }}
                </button>
              </div>
            </div>
          </div>

          <div>
            <p class="label">Variables <span class="font-normal text-faint">click to insert, or type <code class="font-mono">{</code> · Ctrl+Space</span></p>
            <div class="flex flex-wrap gap-1.5">
              <button v-for="variable in commandVariables" :key="variable" class="rounded-md border border-line bg-sunken px-2 py-1 font-mono text-xs text-accent transition-colors hover:border-accent hover:bg-accent-soft" type="button" @click="insertVariable(variable)">
                {{ variable }}
              </button>
            </div>
          </div>

          <div class="space-y-3 border-t border-line pt-5">
            <label class="flex items-center justify-between gap-3 text-sm">
              <span>
                <span class="block font-medium">Enabled</span>
                <span class="block text-xs text-muted">Disabled commands are ignored in every group.</span>
              </span>
              <input v-model="form.enabled" type="checkbox" role="switch" class="switch">
            </label>
            <label class="flex items-center justify-between gap-3 text-sm">
              <span>
                <span class="block font-medium">Exact match</span>
                <span class="block text-xs text-muted">Only fire when the message matches the trigger exactly, with no extra words.</span>
              </span>
              <input v-model="form.exactMatch" type="checkbox" role="switch" class="switch">
            </label>
            <fieldset class="text-sm">
              <legend class="font-medium">Groups</legend>
              <span class="flex items-center gap-2 text-xs text-muted">
                {{ form.groups.length ? `${form.groups.length} selected` : "Leave all unchecked to allow every group." }}
                <button v-if="form.groups.length" type="button" class="ml-auto font-medium text-accent underline underline-offset-2" @click="form.groups = []">Clear all</button>
              </span>
              <p v-if="groupsError" class="mt-2 text-xs text-warn-text">{{ groupsError }}</p>
              <div v-if="loadingGroups" class="mt-2 space-y-2.5 rounded-md border border-line p-3" aria-busy="true" aria-label="Loading groups">
                <div v-for="n in 4" :key="n" class="flex animate-pulse items-center gap-2">
                  <span class="size-4 rounded bg-sunken"></span>
                  <span class="h-3 rounded bg-sunken" :style="{ width: `${[60, 45, 70, 35][n - 1]}%` }"></span>
                </div>
              </div>
              <p v-else-if="!groupsError && !groupOptions.length" class="mt-2 rounded-md border border-dashed border-line px-3 py-4 text-center text-xs text-muted">This session isn't in any group yet.</p>
              <div v-else-if="groupOptions.length" class="mt-2 overflow-hidden rounded-md border border-line">
                <label class="relative block border-b border-line">
                  <span class="sr-only">Search groups</span>
                  <i class="icon-[material-symbols--search-rounded] pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-faint"></i>
                  <input v-model="groupQuery" type="search" class="w-full bg-transparent py-2 pr-2 pl-8 outline-none" placeholder="Search groups" @keydown.enter.prevent>
                </label>
                <div class="max-h-48 space-y-1.5 overflow-y-auto overscroll-contain p-2">
                  <label v-for="group in filteredGroups" :key="group.id" class="flex min-w-0 items-center gap-2">
                    <input v-model="form.groups" type="checkbox" class="check" :value="group.id">
                    <span class="truncate">{{ group.name }}</span>
                  </label>
                  <p v-if="!filteredGroups.length" class="py-2 text-center text-xs text-muted">No group matches “{{ groupQuery }}”.</p>
                </div>
              </div>
            </fieldset>
          </div>
        </div>

      <aside class="flex flex-col overflow-hidden rounded-lg border border-line bg-canvas lg:sticky lg:top-5" aria-label="Preview">
        <header class="flex items-center gap-3 border-b border-line bg-sunken px-3 py-2.5">
          <span class="grid size-8 shrink-0 place-items-center rounded-full bg-raised text-muted" aria-hidden="true"><i class="icon-[material-symbols--group-rounded] text-lg"></i></span>
          <span class="min-w-0">
            <span class="block truncate text-sm font-medium">{{ SAMPLE_VARIABLES.group_name }}</span>
            <span class="block text-xs text-faint">Preview with sample group data</span>
          </span>
        </header>

        <div class="flex min-h-56 flex-col gap-2 p-3 text-sm" aria-live="polite">
          <p class="bubble bubble-in"><span class="block text-xs font-medium text-accent">Member</span>{{ previewText || "…" }}</p>
          <p v-if="!form.trigger" class="m-auto max-w-56 text-center text-xs text-faint">Set a trigger to see how the bot answers.</p>
          <p v-else-if="!preview.matches" class="m-auto max-w-56 text-center text-xs text-warn-text">No reply. This message doesn't match <code class="font-mono">{{ form.trigger }}</code>.</p>
          <template v-else-if="form.type === 'webhook'">
            <p class="mx-auto max-w-full truncate rounded-md bg-sunken px-2 py-1 font-mono text-xs text-muted">{{ form.webhookMethod }} {{ form.webhookUrl || "webhook URL" }}</p>
            <p v-if="!form.webhookReply" class="m-auto text-center text-xs text-faint">No reply in WhatsApp.</p>
            <p v-else class="bubble bubble-out">
              <span class="text-muted italic">Webhook response text</span>
              <span v-if="preview.reply" class="mt-1 block border-t border-line pt-1 text-xs text-muted">Fallback: {{ preview.reply }}</span>
            </p>
          </template>
          <p v-else class="bubble bubble-out">{{ preview.reply || "…" }}</p>
        </div>

        <label class="relative border-t border-line p-2">
          <span class="sr-only">Test message</span>
          <input v-model="testText" class="field pr-9 font-mono" :placeholder="sampleText || 'Type a test message'" spellcheck="false" autocomplete="off" @keydown.enter.prevent>
          <i class="icon-[material-symbols--send-rounded] pointer-events-none absolute top-1/2 right-4.5 -translate-y-1/2 text-faint" aria-hidden="true"></i>
        </label>
      </aside>
    </div>

    <footer class="sticky bottom-0 -mx-5 -mb-5 mt-6 flex flex-wrap items-center gap-2 rounded-b-xl border-t border-line bg-raised px-5 py-3">
      <template v-if="askingDiscard">
        <p class="text-sm font-medium" role="alert">Discard unsaved changes?</p>
        <button class="btn ml-auto" type="button" @click="askingDiscard = false">Keep editing</button>
        <button class="btn btn-destructive" type="button" @click="emit('close')">Discard</button>
      </template>
      <template v-else>
        <span class="hidden text-xs text-faint sm:inline">Ctrl/Cmd+Enter to save</span>
        <button class="btn ml-auto" type="button" @click="requestClose">Cancel</button>
        <button class="btn btn-primary" type="submit" :disabled="isSaving || !canSave">
          {{ isSaving ? "Saving…" : command ? "Save changes" : "Create command" }}
        </button>
      </template>
    </footer>
  </form>
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, nextTick, onMounted, reactive, ref } from "vue";
import { useRoute } from "vue-router";
import { paramNames, previewReply, SAMPLE_VARIABLES } from "./preview";
import type { GroupBotCommand, GroupBotCommandPayload, WebhookQueryParam } from "./types";

type TemplateTarget = { type: "body" } | { type: "response" } | { type: "query"; index: number; field: "key" | "value" };

const props = defineProps<{
  command: GroupBotCommand | null;
  isSaving: boolean;
}>();
const typeOptions = [
  { value: "text", label: "Text", hint: "A fixed reply template" },
  { value: "webhook", label: "Webhook", hint: "Call a URL, reply with its answer" },
] as const;

const emit = defineEmits<{
  close: [];
  save: [payload: GroupBotCommandPayload];
}>();

const activeTemplateTarget = ref<TemplateTarget>({ type: "body" });
const jsonUndoStack = ref<string[]>([]);
const jsonRedoStack = ref<string[]>([]);
const showVariableAutocomplete = ref(false);
const variableAutocompleteQuery = ref("");
const form = reactive<GroupBotCommandPayload>({
  trigger: "",
  type: "text",
  response: "",
  description: "",
  webhookUrl: "",
  webhookMethod: "POST",
  webhookBody: "",
  webhookQuery: [],
  webhookReply: true,
  enabled: true,
  exactMatch: false,
  groups: [],
});

// Groups this session is in; selected groups the bot has left still show by ID so they can be unchecked
const route = useRoute();
const groups = ref<{ id: string; name: string }[]>([]);
const groupsError = ref("");
const loadingGroups = ref(true);
const groupQuery = ref("");
const groupOptions = computed(() => [...groups.value, ...form.groups.filter((id) => !groups.value.some((g) => g.id === id)).map((id) => ({ id, name: id }))]);
const filteredGroups = computed(() => {
  const q = groupQuery.value.trim().toLowerCase();
  return q ? groupOptions.value.filter((g) => `${g.name} ${g.id}`.toLowerCase().includes(q)) : groupOptions.value;
});
onMounted(async () => {
  try {
    groups.value = (await axios.get(`/panel/api/sessions/${encodeURIComponent(String(route.params.sid))}/groups`)).data.groups || [];
  } catch (error: any) {
    groupsError.value = error?.response?.data || "Failed to load groups";
  } finally {
    loadingGroups.value = false;
  }
});

const canSave = computed(() => {
  if (!form.trigger) return false;
  if (form.type === "text") return Boolean(form.response);
  return Boolean(form.webhookUrl) && !jsonBodyError.value;
});
const jsonBodyError = computed(() => {
  if (form.type !== "webhook" || form.webhookMethod !== "POST") return "";
  const body = form.webhookBody.trim();
  if (!body) return "";

  try {
    JSON.parse(body);
    return "";
  } catch (error: any) {
    return error?.message || "Invalid JSON";
  }
});
const webhookBodyLineNumbers = computed(() => {
  const lines = Math.max(form.webhookBody.split("\n").length, 6);
  return Array.from({ length: lines }, (_, index) => index + 1).join("\n");
});
const commandVariables = computed(() => {
  const defaults = ["{text}", "{sender}", "{param_1}", "{param_text}", "{params}", "{group_name}", "{group_id}", "{participant_count}", "{admin_count}", "{description}", "{owner}", "{created_at}"];
  const named = paramNames(form.trigger).map((name) => `{${name}}`);
  return Array.from(new Set([...named, ...defaults]));
});
const filteredCommandVariables = computed(() => {
  const query = variableAutocompleteQuery.value.toLowerCase();
  if (!query) return commandVariables.value;
  return commandVariables.value.filter((variable) => variable.toLowerCase().includes(query));
});
const showResponseInput = computed(() => {
  if(form.type === "text") return true;
  return !!form.webhookReply;
})

const createLocalId = () => `row_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const resetJsonHistory = () => {
  jsonUndoStack.value = [];
  jsonRedoStack.value = [];
};
const resetForm = () => {
  Object.assign(form, {
    trigger: "",
    type: "text",
    response: "",
    description: "",
    webhookUrl: "",
    webhookMethod: "POST",
    webhookBody: "",
    webhookQuery: [],
    webhookReply: false,
    enabled: true,
    exactMatch: false,
    groups: [],
  } satisfies GroupBotCommandPayload);
  activeTemplateTarget.value = { type: "body" };
  showVariableAutocomplete.value = false;
  resetJsonHistory();
};
const loadCommand = (command: GroupBotCommand | null) => {
  if (!command) {
    resetForm();
    return;
  }

  Object.assign(form, {
    trigger: command.trigger,
    type: command.type || "text",
    response: command.response || "",
    description: command.description || "",
    webhookUrl: command.webhookUrl || "",
    webhookMethod: command.webhookMethod || "POST",
    webhookBody: command.webhookBody || "",
    webhookQuery: (command.webhookQuery || []).map((param) => ({ ...param, id: createLocalId() })),
    webhookReply: command.webhookReply ?? true,
    enabled: command.enabled,
    exactMatch: command.exactMatch,
    groups: [...(command.groups || [])],
  } satisfies GroupBotCommandPayload);
  resetJsonHistory();
};
// Dirty tracking: compare the form against the snapshot taken when the command loaded.
const snapshot = () => JSON.stringify({ ...form, webhookQuery: form.webhookQuery.map(({ key, value, enabled }) => ({ key, value, enabled })) });
let loaded = "";
// Asked inline in the footer: a second dialog on top would fight this one's focus trap
const askingDiscard = ref(false);
const requestClose = () => {
  if (snapshot() === loaded) emit("close");
  else askingDiscard.value = true;
};
defineExpose({ requestClose });
const saveShortcut = () => {
  if (canSave.value && !props.isSaving) submit();
};

const testText = ref("");
const sampleText = computed(() => [form.trigger.split(/\s+/)[0], ...paramNames(form.trigger).map((name) => (name === "date" ? "2026-12-01" : name))].join(" ").trim());
const previewText = computed(() => testText.value || sampleText.value);
const preview = computed(() => previewReply(form, previewText.value));
const submit = () => {
  if (jsonBodyError.value) return;
  emit("save", {
    ...form,
    webhookQuery: form.webhookQuery.map(({ key, value, enabled }) => ({ key, value, enabled })),
  });
};
const addWebhookQueryParam = () => {
  form.webhookQuery.push({ id: createLocalId(), key: "", value: "", enabled: true });
};
const removeWebhookQueryParam = (index: number) => {
  form.webhookQuery.splice(index, 1);
};
const setActiveTemplateTarget = (type: "body" | "response" | "query", index?: number, field?: "key" | "value") => {
  if (type === "body") activeTemplateTarget.value = { type: "body" };
  else if (type === "response") activeTemplateTarget.value = { type: "response" };
  else activeTemplateTarget.value = { type: "query", index: index || 0, field: field || "value" };
};
const updateVariableAutocomplete = (value: string) => {
  const match = value.match(/\{([a-z0-9_]*)$/i);
  showVariableAutocomplete.value = Boolean(match);
  variableAutocompleteQuery.value = match?.[1] || "";
};
const insertVariable = (variable: string) => {
  const target = activeTemplateTarget.value;
  if (target.type === "query") {
    const row = form.webhookQuery[target.index];
    if (row) row[target.field] = `${row[target.field] || ""}${variable}`;
  } else if (target.type === "response") {
    form.response = `${form.response || ""}${variable}`;
  } else {
    recordJsonUndoSnapshot();
    form.webhookBody = `${form.webhookBody || ""}${variable}`;
  }
  showVariableAutocomplete.value = false;
};
const replaceTrailingVariableQuery = (value: string, variable: string) => value.replace(/\{[a-z0-9_]*$/i, variable);
const applyAutocompleteVariable = (variable: string) => {
  const target = activeTemplateTarget.value;
  if (target.type === "query") {
    const row = form.webhookQuery[target.index];
    if (row) row[target.field] = replaceTrailingVariableQuery(row[target.field] || "", variable);
  } else if (target.type === "response") {
    form.response = replaceTrailingVariableQuery(form.response || "", variable);
  } else {
    recordJsonUndoSnapshot();
    form.webhookBody = replaceTrailingVariableQuery(form.webhookBody || "", variable);
  }
  showVariableAutocomplete.value = false;
};
const handleTemplateEditorKeydown = (event: KeyboardEvent, type: "response" | "query", index?: number, field?: "key" | "value") => {
  setActiveTemplateTarget(type, index, field);

  if ((event.ctrlKey || event.metaKey) && event.key === " ") {
    event.preventDefault();
    showVariableAutocomplete.value = true;
    variableAutocompleteQuery.value = "";
    return;
  }
  if (!showVariableAutocomplete.value) return;
  if (event.key === "Escape") {
    event.preventDefault();
    showVariableAutocomplete.value = false;
    return;
  }
  if (event.key !== "Enter" && event.key !== "Tab") return;

  const variable = filteredCommandVariables.value[0];
  if (!variable) return;
  event.preventDefault();
  applyAutocompleteVariable(variable);
};
const recordJsonUndoSnapshot = () => {
  const current = form.webhookBody;
  if (jsonUndoStack.value.at(-1) === current) return;

  jsonUndoStack.value.push(current);
  if (jsonUndoStack.value.length > 100) jsonUndoStack.value.shift();
  jsonRedoStack.value = [];
};
const restoreJsonBody = (textarea: HTMLTextAreaElement, value: string) => {
  form.webhookBody = value;
  nextTick(() => {
    const position = Math.min(value.length, textarea.selectionStart);
    textarea.selectionStart = position;
    textarea.selectionEnd = position;
  });
};
const undoJsonBody = (textarea: HTMLTextAreaElement) => {
  const previous = jsonUndoStack.value.pop();
  if (previous === undefined) return;
  jsonRedoStack.value.push(form.webhookBody);
  restoreJsonBody(textarea, previous);
};
const redoJsonBody = (textarea: HTMLTextAreaElement) => {
  const next = jsonRedoStack.value.pop();
  if (next === undefined) return;
  jsonUndoStack.value.push(form.webhookBody);
  restoreJsonBody(textarea, next);
};
const updateWebhookBodySelection = (textarea: HTMLTextAreaElement, nextValue: string, nextStart: number, nextEnd = nextStart) => {
  recordJsonUndoSnapshot();
  form.webhookBody = nextValue;
  nextTick(() => {
    textarea.selectionStart = nextStart;
    textarea.selectionEnd = nextEnd;
  });
};
const formatWebhookBody = () => {
  const body = form.webhookBody.trim();
  if (!body) return;
  recordJsonUndoSnapshot();
  form.webhookBody = JSON.stringify(JSON.parse(body), null, 2);
};
const minifyWebhookBody = () => {
  const body = form.webhookBody.trim();
  if (!body) return;
  recordJsonUndoSnapshot();
  form.webhookBody = JSON.stringify(JSON.parse(body));
};
const getSelectedLineRange = (value: string, start: number, end: number) => {
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  const lineEndIndex = value.indexOf("\n", end);
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;
  return { lineStart, lineEnd };
};
const indentJsonSelection = (textarea: HTMLTextAreaElement) => {
  const value = form.webhookBody;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const { lineStart, lineEnd } = getSelectedLineRange(value, start, end);
  const selected = value.slice(lineStart, lineEnd);
  const indented = selected
    .split("\n")
    .map((line) => `  ${line}`)
    .join("\n");
  updateWebhookBodySelection(textarea, `${value.slice(0, lineStart)}${indented}${value.slice(lineEnd)}`, start + 2, end + 2 * selected.split("\n").length);
};
const outdentJsonSelection = (textarea: HTMLTextAreaElement) => {
  const value = form.webhookBody;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const { lineStart, lineEnd } = getSelectedLineRange(value, start, end);
  const before = value.slice(0, lineStart);
  const selected = value.slice(lineStart, lineEnd);
  const after = value.slice(lineEnd);
  let removedBeforeStart = 0;
  let removedBeforeEnd = 0;
  let cursor = lineStart;
  const outdented = selected
    .split("\n")
    .map((line) => {
      const removed = line.startsWith("  ") ? 2 : line.startsWith(" ") ? 1 : 0;
      if (cursor < start) removedBeforeStart += Math.min(removed, start - cursor);
      if (cursor < end) removedBeforeEnd += Math.min(removed, end - cursor);
      cursor += line.length + 1;
      return line.slice(removed);
    })
    .join("\n");
  updateWebhookBodySelection(textarea, `${before}${outdented}${after}`, Math.max(lineStart, start - removedBeforeStart), Math.max(lineStart, end - removedBeforeEnd));
};
const handleJsonEditorKeydown = (event: KeyboardEvent) => {
  const textarea = event.target as HTMLTextAreaElement;
  const isModifier = event.metaKey || event.ctrlKey;

  if (isModifier && event.key.toLowerCase() === "z") {
    event.preventDefault();
    if (event.shiftKey) redoJsonBody(textarea);
    else undoJsonBody(textarea);
    return;
  }
  if (isModifier && event.key.toLowerCase() === "y") {
    event.preventDefault();
    redoJsonBody(textarea);
    return;
  }
  if (isModifier && event.key === "]") {
    event.preventDefault();
    indentJsonSelection(textarea);
    return;
  }
  if (isModifier && event.key === "[") {
    event.preventDefault();
    outdentJsonSelection(textarea);
    return;
  }
  if (isModifier && event.key === " ") {
    event.preventDefault();
    showVariableAutocomplete.value = true;
    variableAutocompleteQuery.value = "";
    return;
  }
  if (showVariableAutocomplete.value && (event.key === "Enter" || event.key === "Tab")) {
    const variable = filteredCommandVariables.value[0];
    if (variable) {
      event.preventDefault();
      applyAutocompleteVariable(variable);
      return;
    }
  }
  if (isModifier && event.shiftKey && event.key.toLowerCase() === "f") {
    event.preventDefault();
    formatWebhookBody();
    return;
  }
  if (isModifier && event.shiftKey && event.key.toLowerCase() === "m") {
    event.preventDefault();
    minifyWebhookBody();
    return;
  }
  if (event.key !== "Tab") return;

  event.preventDefault();
  if (event.shiftKey) {
    outdentJsonSelection(textarea);
    return;
  }
  if (textarea.selectionStart !== textarea.selectionEnd) {
    indentJsonSelection(textarea);
    return;
  }
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const value = form.webhookBody;
  updateWebhookBodySelection(textarea, `${value.slice(0, start)}  ${value.slice(end)}`, start + 2);
};
// Parent keys this component by command id, so a fresh instance loads each command once.
loadCommand(props.command);
loaded = snapshot();
</script>
