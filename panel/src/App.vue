<template>
  <router-view v-if="isAuthRoute" />
  <div v-else class="min-h-svh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
    <!-- Mobile: logo + scrollable nav row (scrolls away, header stays). Desktop: fixed-height expanded sidebar. -->
    <aside class="flex items-center gap-2 border-b border-line bg-sidebar px-3 py-2 lg:sticky lg:top-0 lg:h-svh lg:flex-col lg:items-stretch lg:border-r lg:border-b-0 lg:p-3">
      <router-link to="/" class="flex shrink-0 items-center gap-2.5 lg:mb-4 lg:px-1.5 lg:py-1" aria-label="WAPI home">
        <img :src="logo" alt="" class="size-8">
        <span class="text-base font-semibold tracking-tight max-sm:sr-only">WAPI</span>
      </router-link>

      <nav class="flex min-w-0 gap-1 overflow-x-auto lg:flex-col lg:gap-4" aria-label="Main">
        <div v-for="group in nav" :key="group.label" class="flex gap-1 lg:flex-col" role="group" :aria-label="group.label">
          <p class="px-3 pb-1 text-xs font-medium tracking-wide text-faint uppercase max-lg:hidden">{{ group.label }}</p>
          <router-link v-for="item in group.items" :key="item.path" :to="item.path" class="nav-item max-lg:w-auto" :aria-current="isActive(item.path) ? 'page' : undefined">
            <i :class="item.icon" class="shrink-0 text-xl" aria-hidden="true"></i>{{ item.label }}
          </router-link>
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

        <button class="btn btn-icon" type="button" :aria-label="theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'" :title="theme === 'dark' ? 'Light mode' : 'Dark mode'" @click="toggleTheme">
          <i :class="theme === 'dark' ? 'icon-[material-symbols--light-mode-outline-rounded]' : 'icon-[material-symbols--dark-mode-outline-rounded]'" class="text-xl" aria-hidden="true"></i>
        </button>

        <Menu as="div" class="relative">
          <MenuButton class="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-sunken" aria-label="Account menu">
            <span class="grid size-8 place-items-center rounded-full bg-accent-soft text-sm font-semibold uppercase text-accent">{{ currentUser[0] || "?" }}</span>
            <span class="max-w-32 truncate text-sm font-medium max-sm:hidden">{{ currentUser }}</span>
            <i class="icon-[material-symbols--expand-more-rounded] text-lg text-faint" aria-hidden="true"></i>
          </MenuButton>
          <MenuItems class="dialog absolute right-0 mt-2 w-56 p-1 focus:outline-none">
            <p class="truncate px-3 py-2 text-xs text-muted">Signed in as <span class="font-medium text-ink">{{ currentUser }}</span></p>
            <MenuItem v-slot="{ active }">
              <button type="button" class="nav-item" :data-headlessui-state="active ? 'active' : undefined" @click="router.push(`/admins/${encodeURIComponent(currentUser)}/reset`)">
                <i class="icon-[material-symbols--lock-reset-rounded] text-xl" aria-hidden="true"></i>Change password
              </button>
            </MenuItem>
            <MenuItem v-slot="{ active }">
              <button type="button" class="nav-item" :data-headlessui-state="active ? 'active' : undefined" @click="logout">
                <i class="icon-[material-symbols--logout-rounded] text-xl" aria-hidden="true"></i>Sign out
              </button>
            </MenuItem>
          </MenuItems>
        </Menu>
      </header>

      <main>
        <nav v-if="crumbs.length > 1" aria-label="Breadcrumb" class="px-4 pt-5 sm:px-6 lg:px-8">
          <ol class="flex min-w-0 items-center gap-1 text-sm text-muted">
            <li v-for="(c, i) in crumbs" :key="i" class="flex min-w-0 items-center gap-1">
              <i v-if="i" class="icon-[material-symbols--chevron-right-rounded] shrink-0 text-faint" aria-hidden="true"></i>
              <router-link v-if="c.to" :to="c.to" class="truncate hover:text-ink hover:underline">{{ c.label }}</router-link>
              <span v-else class="truncate font-medium text-ink" aria-current="page">{{ c.label }}</span>
            </li>
          </ol>
        </nav>
        <router-view />
      </main>
    </div>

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
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import logo from "./assets/logo.svg";
import ConfirmDialog from "./components/ConfirmDialog.vue";
import { confirmDialog } from "./confirm";
import { addLog, currentUser, online, sessions, toasts } from "./state";
import type { ToastType, WaSession } from "./types";

const nav = [
  {
    label: "WhatsApp",
    items: [
      { path: "/", label: "Dashboard", icon: "icon-[material-symbols--dashboard-outline-rounded]" },
      { path: "/sessions", label: "Sessions", icon: "icon-[material-symbols--devices-rounded]" },
    ],
  },
  {
    label: "Settings",
    items: [
      { path: "/combos", label: "Combos", icon: "icon-[material-symbols--stacks-outline-rounded]" },
      { path: "/api-keys", label: "API keys", icon: "icon-[material-symbols--key-outline-rounded]" },
      { path: "/admins", label: "Admins", icon: "icon-[material-symbols--group-outline-rounded]" },
    ],
  },
];

const route = useRoute();
const router = useRouter();
const isAuthRoute = computed(() => !!route.meta.bare);
const isActive = (path: string) => (path === "/" ? route.path === "/" : route.path === path || route.path.startsWith(`${path}/`));
const page = computed(() => ({ title: route.meta.title ?? "", subtitle: route.meta.subtitle ?? "" }));
// Dashboard › section (everything deeper is a modal)
const crumbs = computed((): { label: string; to?: string }[] => (route.path === "/" ? [] : [{ label: "Dashboard", to: "/" }, { label: page.value.title }]));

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

// Theme: initial value set pre-paint in index.html
const theme = ref(document.documentElement.dataset.theme === "light" ? "light" : "dark");
const toggleTheme = () => {
  theme.value = theme.value === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = theme.value;
  try {
    localStorage.setItem("theme", theme.value);
  } catch {}
};

const toastIcons: Record<ToastType, string> = {
  success: "icon-[material-symbols--check-circle-rounded] text-ok-text",
  error: "icon-[material-symbols--error-rounded] text-danger-text",
  info: "icon-[material-symbols--info-rounded] text-muted",
  warning: "icon-[material-symbols--warning-rounded] text-warn-text",
};

// Log state changes of every session
const lastState = new Map<string, { state: string; qr: string }>();
const logStates = (list: WaSession[]) => {
  for (const s of list) {
    const now = { state: `${s.state.toLowerCase().replace("_", " ")}, connection ${s.connection || "none"}`, qr: s.qr_code };
    const prev = lastState.get(s.id);
    lastState.set(s.id, now);
    if (prev?.state !== now.state) addLog(`[${s.id}] ${now.state}`, s.state === "READY" ? "success" : s.connection === "close" ? "error" : "info");
    else if (now.qr && now.qr !== prev.qr) addLog(`[${s.id}] New QR code issued`, "info");
  }
};

const EventSource = NativeEventSource || EventSourcePolyfill;
let es: EventSource | undefined;
onMounted(() => {
  if (isAuthRoute.value) return;
  axios
    .get("/auth/me")
    .then(({ data }) => {
      currentUser.value = data.user?.username || "";
    })
    .catch(() => {});
  es = new EventSource(`/panel/sse`);
  es.onopen = () => {
    addLog("Stream connected", "success");
    online.value = true;
  };
  es.onerror = () => {
    if (online.value) addLog("Stream lost, reconnecting", "error");
    online.value = false;
  };
  es.onmessage = (event) => {
    sessions.value = JSON.parse(event.data).sessions;
    logStates(sessions.value);
  };
});
onBeforeUnmount(() => es?.close());
</script>
