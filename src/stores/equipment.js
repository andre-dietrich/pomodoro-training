import { createSingletonRecordStore } from "./singletonRecordStore.js";

export const useEquipmentStore = createSingletonRecordStore("equipment", "equipment");
