<template>
  <div class="w-full space-y-6 px-4 pt-4 pb-6 sm:px-6 lg:px-8">
    <section class="panel overflow-hidden" aria-labelledby="sessions-heading">
      <div class="flex items-center gap-3 border-b border-line px-4 py-3">
        <h2 id="sessions-heading" class="flex-1 text-base font-semibold">Sessions <span class="tabular font-normal text-faint">{{ sessions.length }}</span></h2>
        <button class="btn btn-primary btn-sm" type="button" @click="router.push('/sessions/new')"><i class="icon-[material-symbols--add-rounded]"></i>New session</button>
      </div>
      <div v-if="sessions.length === 0" class="px-6 py-12 text-center">
        <p class="font-medium">No sessions yet</p>
        <p class="mx-auto mt-1 max-w-sm text-sm text-muted">A session is one linked WhatsApp number. Create one, then scan its QR code.</p>
      </div>
      <div v-else class="overflow-x-auto">
        <table class="table">
          <thead>
            <tr>
              <th>Session</th>
              <th>Number</th>
              <th>Status</th>
              <th class="text-right"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in sessions" :key="s.id">
              <td>
                <p class="font-medium">{{ s.name || s.id }}</p>
                <p v-if="s.name" class="text-xs text-muted">{{ s.id }}</p>
              </td>
              <td class="tabular text-muted">{{ phoneOf(s) ? `+${phoneOf(s)}` : "–" }}</td>
              <td>
                <span class="badge" :data-tone="sessionStatus(s, online).tone"><span class="dot"></span>{{ sessionStatus(s, online).label }}</span>
              </td>
              <td>
                <div class="row-actions justify-end">
                  <router-link class="btn btn-sm btn-icon" :to="`/sessions/${encodeURIComponent(s.id)}`" :aria-label="`View ${s.id}`" title="View"><i class="icon-[material-symbols--visibility-outline-rounded]"></i></router-link>
                  <router-link class="btn btn-sm btn-icon" :to="botHref(s.id)" :aria-label="`Chat bot for ${s.id}`" title="Chat bot"><i class="icon-[material-symbols--smart-toy-outline-rounded]"></i></router-link>
                  <button class="btn btn-sm btn-icon btn-danger" type="button" :aria-label="`Delete ${s.id}`" title="Delete" :disabled="busy !== ''" @click="removeSession(s.id)">
                    <i class="icon-[material-symbols--delete-outline-rounded]"></i>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <router-view />
  </div>
</template>

<script setup lang="ts">
import axios from "axios";
import { useRouter } from "vue-router";
import { confirmDialog } from "../confirm";
import { phoneOf, sessionStatus, useSessionRun } from "../session";
import { online, sessions } from "../state";

const router = useRouter();
const { busy, run } = useSessionRun();

const botHref = (id: string) => `/sessions/${encodeURIComponent(id)}/chat-bot`;

const removeSession = async (id: string) => {
  if (
    !(await confirmDialog({
      title: `Delete session “${id}”?`,
      message: "The device is logged out, its chat bot commands are removed and it leaves every combo. This can't be undone.",
      confirmLabel: "Delete",
      danger: true,
    }))
  )
    return;
  await run("delete", id, "Deleting session", "Failed to delete session", () => axios.delete(`/panel/api/sessions/${encodeURIComponent(id)}`));
};
</script>
