<template>
  <AuthPage v-if="isAuthRoute" :setup="route === '/setup'" />
  <div v-else class="min-h-svh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
    <!-- Mobile: logo + scrollable nav row (scrolls away, header stays). Desktop: fixed-height expanded sidebar. -->
    <aside class="flex items-center gap-2 border-b border-line bg-sidebar px-3 py-2 lg:sticky lg:top-0 lg:h-svh lg:flex-col lg:items-stretch lg:border-r lg:border-b-0 lg:p-3">
      <a href="/" class="flex shrink-0 items-center gap-2.5 lg:mb-4 lg:px-1.5 lg:py-1" aria-label="WAPI home" @click.prevent="go('/')">
        <img :src="logo" alt="" class="size-8">
        <span class="text-base font-semibold tracking-tight max-sm:sr-only">WAPI</span>
      </a>

      <nav class="flex min-w-0 gap-1 overflow-x-auto lg:flex-col lg:gap-4" aria-label="Main">
        <div v-for="group in nav" :key="group.label" class="flex gap-1 lg:flex-col" role="group" :aria-label="group.label">
          <p class="px-3 pb-1 text-xs font-medium tracking-wide text-faint uppercase max-lg:hidden">{{ group.label }}</p>
          <a
            v-for="item in group.items"
            :key="item.path"
            :href="item.path"
            class="nav-item max-lg:w-auto"
            :aria-current="route === item.path ? 'page' : undefined"
            @click.prevent="go(item.path)"
          >
            <i :class="item.icon" class="shrink-0 text-xl" aria-hidden="true"></i>{{ item.label }}
          </a>
        </div>
      </nav>

      <div class="mt-auto space-y-1 max-lg:hidden">
        <a href="/openapi" target="_blank" rel="noopener" class="nav-item">
          <i class="icon-[material-symbols--menu-book-outline-rounded] shrink-0 text-xl" aria-hidden="true"></i>API docs
          <i class="icon-[material-symbols--open-in-new-rounded] ml-auto text-faint" aria-label="opens in new tab"></i>
        </a>
      </div>
    </aside>

    <div class="min-w-0">
      <header class="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-sidebar px-4 py-3 sm:px-6 lg:px-8">
        <div class="min-w-0 flex-1">
          <h1 class="truncate text-lg font-semibold tracking-tight">{{ page.title }}</h1>
          <p class="truncate text-sm text-muted max-sm:hidden">{{ page.subtitle }}</p>
        </div>

        <a href="/session" class="badge" :data-tone="status.tone" role="status" :title="status.title" @click.prevent="go('/session')"><span class="dot"></span>{{ status.label }}</a>

        <button class="btn btn-icon" type="button" :aria-label="theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'" :title="theme === 'dark' ? 'Light mode' : 'Dark mode'" @click="toggleTheme">
          <i :class="theme === 'dark' ? 'icon-[material-symbols--light-mode-outline-rounded]' : 'icon-[material-symbols--dark-mode-outline-rounded]'" class="text-xl" aria-hidden="true"></i>
        </button>

        <Menu as="div" class="relative">
          <MenuButton class="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-sunken" aria-label="Account menu">
            <span class="grid size-8 place-items-center rounded-full bg-accent-soft text-sm font-semibold uppercase text-accent">{{ username[0] || "?" }}</span>
            <span class="max-w-32 truncate text-sm font-medium max-sm:hidden">{{ username }}</span>
            <i class="icon-[material-symbols--expand-more-rounded] text-lg text-faint" aria-hidden="true"></i>
          </MenuButton>
          <MenuItems class="dialog absolute right-0 mt-2 w-56 p-1 focus:outline-none">
            <p class="truncate px-3 py-2 text-xs text-muted">Signed in as <span class="font-medium text-ink">{{ username }}</span></p>
            <MenuItem v-slot="{ active }">
              <button type="button" class="nav-item" :data-headlessui-state="active ? 'active' : undefined" @click="openPassword">
                <i class="icon-[material-symbols--lock-reset-rounded] text-xl" aria-hidden="true"></i>Change password
              </button>
            </MenuItem>
            <MenuItem>
              <button type="button" class="nav-item" @click="logout">
                <i class="icon-[material-symbols--logout-rounded] text-xl" aria-hidden="true"></i>Sign out
              </button>
            </MenuItem>
          </MenuItems>
        </Menu>
      </header>

      <main>
        <DashboardPage v-if="route === '/'" :data="data" :status="status" :go="go" />
        <SessionPage
          v-else-if="route === '/session'"
          :data="data"
          :status="status"
          :account="account"
          :is-session-ready="isSessionReady"
          :logs="logs"
          :add-log="addLog"
          :show-toast="showToast"
          :clear-log="clearLog"
        />
        <ApiKeysPage v-else-if="route === '/api-keys'" :add-log="addLog" :show-toast="showToast" />
        <UsersPage v-else-if="route === '/admins'" :add-log="addLog" :show-toast="showToast" />
        <BotCommandsPage v-else :add-log="addLog" :show-toast="showToast" />
      </main>
    </div>

    <Modal :open="passwordOpen" title="Change password" description="You'll be signed out everywhere and need to sign in again." @close="passwordOpen = false">
      <form class="mt-5 space-y-4" @submit.prevent="changePassword">
        <label class="block">
          <span class="label">New password</span>
          <input v-model="newPassword" type="password" class="field mt-1" minlength="8" maxlength="256" required autocomplete="new-password">
          <span class="hint">At least 8 characters.</span>
        </label>
        <div class="flex justify-end gap-2 pt-1">
          <button class="btn" type="button" @click="passwordOpen = false">Cancel</button>
          <button class="btn btn-primary" type="submit" :disabled="savingPassword">Change password</button>
        </div>
      </form>
    </Modal>

    <div id="toast-container" class="fixed top-4 right-4 space-y-2" aria-live="polite">
      <div v-for="toast in toasts" :key="toast.id" class="toast" role="status">
        <i :class="toastIcons[toast.type]" class="shrink-0 text-lg"></i>
        <span>{{ toast.message }}</span>
      </div>
    </div>
    <ConfirmDialog />
  </div>
</template>

<script setup lang="ts">
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/vue";
import axios from "axios";
import { EventSourcePolyfill, NativeEventSource } from "event-source-polyfill";
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import logo from "./assets/logo.svg";
import ApiKeysPage from "./components/ApiKeysPage.vue";
import AuthPage from "./components/AuthPage.vue";
import BotCommandsPage from "./components/bot/BotCommandsPage.vue";
import ConfirmDialog from "./components/ConfirmDialog.vue";
import DashboardPage from "./components/DashboardPage.vue";
import Modal from "./components/Modal.vue";
import SessionPage from "./components/SessionPage.vue";
import UsersPage from "./components/UsersPage.vue";
import { confirmDialog } from "./confirm";
import type { LogEntry, LogLevel, SessionData, SessionStatus, ToastType } from "./types";

const nav = [
  {
    label: "WhatsApp",
    items: [
      { path: "/", label: "Dashboard", icon: "icon-[material-symbols--dashboard-outline-rounded]" },
      { path: "/session", label: "Session", icon: "icon-[material-symbols--devices-rounded]" },
      { path: "/chat-bot", label: "Chat Bot", icon: "icon-[material-symbols--smart-toy-outline-rounded]" },
    ],
  },
  {
    label: "Settings",
    items: [
      { path: "/api-keys", label: "API keys", icon: "icon-[material-symbols--key-outline-rounded]" },
      { path: "/admins", label: "Admins", icon: "icon-[material-symbols--group-outline-rounded]" },
    ],
  },
];
const meta: Record<string, { title: string; subtitle: string }> = {
  "/": { title: "Dashboard", subtitle: "Overview of the WhatsApp session and panel." },
  "/session": { title: "Session", subtitle: "Link and monitor the WhatsApp account." },
  "/chat-bot": { title: "Chat Bot", subtitle: "Commands apply to every WhatsApp group this account is in." },
  "/api-keys": { title: "API keys", subtitle: "Send a key in the access_token header to call the REST API." },
  "/admins": { title: "Admins", subtitle: "Everyone here has full access to the panel." },
  "/setup": { title: "Setup", subtitle: "" },
  "/login": { title: "Sign in", subtitle: "" },
};
const currentPath = () => (window.location.pathname in meta ? window.location.pathname : "/");
const route = ref(currentPath());
const page = computed(() => meta[route.value]);
const isAuthRoute = computed(() => route.value === "/setup" || route.value === "/login");

// Session expired or signed out elsewhere: back to login
axios.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && !isAuthRoute.value) location.href = "/login";
  return Promise.reject(error);
});
const logout = async () => {
  if (!(await confirmDialog({ title: "Sign out?", message: "You'll need to sign in again to use the panel.", confirmLabel: "Sign out" }))) return;
  try {
    await axios.post("/auth/logout");
  } finally {
    location.href = "/login";
  }
};
const go = (path: string) => {
  if (route.value === path) return;
  history.pushState(null, "", path);
  route.value = path;
};
const onPopState = () => {
  route.value = currentPath();
};
watch(
  route,
  (path) => {
    document.title = `${meta[path].title} · WAPI`;
  },
  { immediate: true },
);

// Theme: initial value set pre-paint in index.html
const theme = ref(document.documentElement.dataset.theme === "light" ? "light" : "dark");
const toggleTheme = () => {
  theme.value = theme.value === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = theme.value;
  try {
    localStorage.setItem("theme", theme.value);
  } catch {}
};

// Current admin + own password change (server revokes all own sessions)
const username = ref("");
const passwordOpen = ref(false);
const newPassword = ref("");
const savingPassword = ref(false);
const openPassword = () => {
  newPassword.value = "";
  passwordOpen.value = true;
};
const changePassword = async () => {
  savingPassword.value = true;
  try {
    await axios.put(`/panel/api/users/${encodeURIComponent(username.value)}/password`, { password: newPassword.value });
    location.href = "/login";
  } catch (error: any) {
    showToast(error.response?.data?.message || "Failed to change password", "error");
  } finally {
    savingPassword.value = false;
  }
};

// Session stream
const streamConnected = ref(false);
const data = reactive<SessionData>({
  qrcode: "",
  user: { id: "", name: "", lid: "" },
  connection: null,
  state: "NOT_READY",
  pairing: { code: "", phone_number: "", requested_at: null },
});
const isSessionReady = computed(() => {
  const connection = String(data.connection || "").toLowerCase();
  return data.state === "READY" || connection === "open" || connection === "connected";
});
const account = computed(() => ({
  name: data.user?.name || "",
  number: data.user?.id?.split(":")[0]?.split("@")[0] || "",
}));
const status = computed<SessionStatus>(() => {
  if (!streamConnected.value)
    return {
      tone: "danger",
      label: "Offline",
      icon: "icon-[material-symbols--cloud-off-rounded]",
      title: "Can't reach the server",
      detail: "The panel lost its connection to the server. Retrying automatically.",
    };
  if (isSessionReady.value) {
    const who = account.value.name ? `${account.value.name} (+${account.value.number})` : `+${account.value.number}`;
    return { tone: "ok", label: "Connected", icon: "icon-[material-symbols--check-circle-rounded]", title: "WhatsApp is connected", detail: `Sending and receiving as ${who}.` };
  }
  if (data.state === "AUTH_REQUIRED")
    return {
      tone: "warn",
      label: "Not linked",
      icon: "icon-[material-symbols--qr-code-scanner-rounded]",
      title: "Link a WhatsApp device",
      detail: "Scan the QR code or use a pairing code below to connect.",
    };
  if (data.connection === "connecting")
    return {
      tone: "warn",
      label: "Connecting",
      icon: "icon-[material-symbols--sync-rounded]",
      spin: true,
      title: "Connecting to WhatsApp",
      detail: "Opening the session. This usually takes a few seconds.",
    };
  return { tone: "danger", label: "Disconnected", icon: "icon-[material-symbols--link-off-rounded]", title: "WhatsApp is disconnected", detail: "The session is closed. Restart it to reconnect." };
});

// Activity log: newest first, capped
const logs = ref<LogEntry[]>([]);
let logSeq = 0;
const addLog = (message: string, level: LogLevel = "default") => {
  logs.value.unshift({ id: ++logSeq, time: new Date(), level, message });
  if (logs.value.length > 300) logs.value.length = 300;
};
const clearLog = () => {
  logs.value = [];
};

// Toasts rendered by Vue (text only, never innerHTML)
const toasts = ref<{ id: number; type: ToastType; message: string }[]>([]);
const toastIcons: Record<ToastType, string> = {
  success: "icon-[material-symbols--check-circle-rounded] text-ok-text",
  error: "icon-[material-symbols--error-rounded] text-danger-text",
  info: "icon-[material-symbols--info-rounded] text-muted",
  warning: "icon-[material-symbols--warning-rounded] text-warn-text",
};
let toastSeq = 0;
const showToast = (message: string, type: ToastType = "info") => {
  const id = ++toastSeq;
  toasts.value.push({ id, type, message: String(message) });
  setTimeout(() => {
    toasts.value = toasts.value.filter((toast) => toast.id !== id);
  }, 4000);
};

watch(
  () => [data.state, data.connection] as const,
  ([state, connection], [prevState, prevConnection]) => {
    if (state === prevState && connection === prevConnection) return;
    const level: LogLevel = state === "READY" ? "success" : connection === "close" ? "error" : "info";
    addLog(`Session ${state.toLowerCase().replace("_", " ")}, connection ${connection || "none"}`, level);
  },
);
watch(
  () => data.qrcode,
  (qr, prev) => {
    if (qr && qr !== prev) addLog("New QR code issued", "info");
  },
);

const EventSource = NativeEventSource || EventSourcePolyfill;
let es: EventSource | undefined;
onMounted(() => {
  window.addEventListener("popstate", onPopState);
  if (isAuthRoute.value) return;
  axios
    .get("/auth/me")
    .then(({ data }) => {
      username.value = data.user?.username || "";
    })
    .catch(() => {});
  es = new EventSource(`/panel/sse`);
  es.onopen = () => {
    addLog("Stream connected", "success");
    streamConnected.value = true;
  };
  es.onerror = () => {
    if (streamConnected.value) addLog("Stream lost, reconnecting", "error");
    streamConnected.value = false;
  };
  es.onmessage = (event) => {
    const { state, user, connection, qr_code, pairing } = JSON.parse(event.data);
    data.state = state;
    data.user = user;
    data.connection = connection;
    data.qrcode = qr_code;
    data.pairing = pairing || { code: "", phone_number: "", requested_at: null };
  };
});
onBeforeUnmount(() => {
  window.removeEventListener("popstate", onPopState);
  es?.close();
});
</script>
