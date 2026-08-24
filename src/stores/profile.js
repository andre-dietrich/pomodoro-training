import { createSingletonRecordStore } from "./singletonRecordStore.js";

export const useProfileStore = createSingletonRecordStore("profile", "profile");
