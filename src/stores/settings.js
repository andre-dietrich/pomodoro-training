import { createSingletonRecordStore } from "./singletonRecordStore.js";

export const useSettingsStore = createSingletonRecordStore("settings", "settings");
