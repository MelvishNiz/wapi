import "./assets/css/main.css";
import { createApp } from "vue";

// @ts-ignore
import App from "./App.vue";
import { router } from "./router";

const app = createApp(App).use(router);

router.isReady().then(() => app.mount("#app"));
