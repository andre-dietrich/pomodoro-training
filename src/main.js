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

createApp(App).use(createPinia()).use(createAppRouter()).use(i18n).mount("#app");

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(new URL("./sw.js", import.meta.url), {
    type: "module",
  });
}
