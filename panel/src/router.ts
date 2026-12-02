import { createRouter, createWebHistory } from "vue-router";
import ApiKeysPage from "./components/ApiKeysPage.vue";
import ApiKeyEditModal from "./components/api-keys/ApiKeyEditModal.vue";
import ApiKeyFormModal from "./components/api-keys/ApiKeyFormModal.vue";
import ApiKeyRevealModal from "./components/api-keys/ApiKeyRevealModal.vue";
import AuthPage from "./components/AuthPage.vue";
import AccessModal from "./components/bot/AccessModal.vue";
import BotCommandsPage from "./components/bot/BotCommandsPage.vue";
import CommandModal from "./components/bot/CommandModal.vue";
import ComboModal from "./components/combos/ComboModal.vue";
import CombosPage from "./components/CombosPage.vue";
import DashboardPage from "./components/DashboardPage.vue";
import NewSessionModal from "./components/session/NewSessionModal.vue";
import SessionModal from "./components/session/SessionModal.vue";
import SessionPage from "./components/SessionPage.vue";
import NewAdminModal from "./components/users/NewAdminModal.vue";
import ResetPasswordModal from "./components/users/ResetPasswordModal.vue";
import UsersPage from "./components/UsersPage.vue";

declare module "vue-router" {
  interface RouteMeta {
    title?: string;
    subtitle?: string;
    // Standalone page: rendered without the panel shell
    bare?: boolean;
  }
}

// Pages own their modals: each modal is a child route rendered in the page's <router-view>
export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/setup", component: AuthPage, props: { setup: true }, meta: { title: "Setup", bare: true } },
    { path: "/login", component: AuthPage, props: { setup: false }, meta: { title: "Sign in", bare: true } },
    { path: "/", component: DashboardPage, meta: { title: "Dashboard", subtitle: "Overview of the WhatsApp session and panel." } },
    {
      path: "/sessions",
      component: SessionPage,
      meta: { title: "Sessions", subtitle: "Link and monitor WhatsApp accounts, one session per number." },
      children: [
        { path: "new", component: NewSessionModal },
        { path: ":id", component: SessionModal },
        {
          path: ":sid/chat-bot",
          component: BotCommandsPage,
          children: [
            { path: "access", component: AccessModal },
            { path: "commands/new", component: CommandModal },
            { path: "commands/:cid", component: CommandModal },
          ],
        },
      ],
    },
    {
      path: "/combos",
      component: CombosPage,
      meta: { title: "Combos", subtitle: "Groups of sessions an API key sends through. Last sender to a contact wins, else round robin." },
      children: [
        { path: "new", component: ComboModal },
        { path: ":id/edit", component: ComboModal },
      ],
    },
    {
      path: "/api-keys",
      component: ApiKeysPage,
      meta: { title: "API keys", subtitle: "Send a key in the access_token header to call the REST API." },
      children: [
        { path: "new", component: ApiKeyFormModal },
        { path: ":id/edit", component: ApiKeyEditModal },
        { path: ":id/key", component: ApiKeyRevealModal },
      ],
    },
    {
      path: "/admins",
      component: UsersPage,
      meta: { title: "Admins", subtitle: "Everyone here has full access to the panel." },
      children: [
        { path: "new", component: NewAdminModal },
        { path: ":username/reset", component: ResetPasswordModal },
      ],
    },
    { path: "/:rest(.*)*", redirect: "/" },
  ],
});

router.afterEach((to) => {
  document.title = `${to.meta.title ?? ""} · WAPI`;
});
