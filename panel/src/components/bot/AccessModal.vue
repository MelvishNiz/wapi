<template>
  <Modal title="Who can run commands" description="Only these numbers can trigger commands. Leave empty to let everyone in the group use them." @close="close">
    <div class="mt-5">
      <div class="mb-2 flex items-center justify-between gap-2">
        <p class="label mb-0">Allowed numbers <span class="tabular font-normal text-faint">{{ draft.length || "" }}</span></p>
        <button class="btn" type="button" @click="openItem(-1)"><i class="icon-[material-symbols--add-rounded]"></i>Add number</button>
      </div>
      <ul v-if="draft.length" class="max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line">
        <li v-for="(entry, index) in draft" :key="entry" class="flex items-center gap-2 py-1.5 pr-1.5 pl-3">
          <span class="min-w-0 flex-1 truncate font-mono text-sm">{{ entry }}</span>
          <button class="btn btn-sm btn-icon" type="button" :aria-label="`Edit ${entry}`" title="Edit" @click="openItem(index)"><i class="icon-[material-symbols--edit-outline-rounded]"></i></button>
          <button class="btn btn-sm btn-icon btn-danger" type="button" :aria-label="`Remove ${entry}`" title="Remove" @click="draft.splice(index, 1)"><i class="icon-[material-symbols--delete-outline-rounded]"></i></button>
        </li>
      </ul>
      <p v-else class="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Empty. Everyone in the group can run commands.</p>
      <div class="mt-5 flex justify-end gap-2">
        <button class="btn" type="button" @click="close">Cancel</button>
        <button class="btn btn-primary" type="button" :disabled="saving || !dirty" @click="save">{{ saving ? "Saving…" : "Save list" }}</button>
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
</template>

<script setup lang="ts">
import axios from "axios";
import { computed, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { addLog, notifyFail, showToast } from "../../state";
import Modal from "../BaseModal.vue";

const props = defineProps<{ whitelist: string[] }>();
const emit = defineEmits<{ savedWhitelist: [list: string[]] }>();

const route = useRoute();
const router = useRouter();
const sid = computed(() => String(route.params.sid));
const saving = ref(false);

// Edited as a draft; re-seeded until the user touches it (the saved list loads with the page)
const draft = ref<string[]>([...props.whitelist]);
const dirty = computed(() => draft.value.join("\n") !== props.whitelist.join("\n"));
watch(
  () => props.whitelist,
  (list) => {
    if (!dirty.value) draft.value = [...list];
  },
);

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
const itemDuplicate = computed(() => draft.value.some((entry, index) => index !== item.index && normalizeJid(entry) === itemJid.value));
const openItem = (index: number) => Object.assign(item, { open: true, index, value: draft.value[index] ?? "" });
const saveItem = () => {
  if (!itemJid.value || itemDuplicate.value) return;
  if (item.index < 0) draft.value.push(itemJid.value);
  else draft.value[item.index] = itemJid.value;
  item.open = false;
};

const close = () => router.push(`/sessions/${encodeURIComponent(sid.value)}/chat-bot`);
const save = async () => {
  saving.value = true;
  try {
    const response = await axios.put(`/panel/api/sessions/${encodeURIComponent(sid.value)}/group-bot/settings`, { adminWhitelist: draft.value });
    emit("savedWhitelist", response.data.settings?.adminWhitelist ?? []);
    addLog(response.data.message, "success");
    showToast(response.data.message, "success");
    close();
  } catch (error) {
    notifyFail(error, "Failed to save whitelist");
  } finally {
    saving.value = false;
  }
};
</script>
