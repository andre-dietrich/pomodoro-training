import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import { createAppRouter } from "./router/index.js";
import { i18n } from "./i18n/index.js";
import { applyTheme, getTheme } from "./theme.js";
import "./styles/tailwind.css";
import "./styles/base.css";
import "./styles/motion.css";

applyTheme(getTheme());

// Task 20 fix round 1: mount only after the router's initial navigation resolves, so App.vue's
// first render already has the real route (and its meta.layout) instead of the transient
// START_LOCATION (empty meta) - avoids an extra tabs->flow layout swap/transition on first paint.
const router = createAppRouter();
const app = createApp(App).use(createPinia()).use(router).use(i18n);
router.isReady().then(() => app.mount("#app"));

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(new URL("./sw.js", import.meta.url), {
    type: "module",
  });
}
