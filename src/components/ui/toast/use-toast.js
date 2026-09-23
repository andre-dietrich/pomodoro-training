import { reactive } from "vue";

// Small, purpose-built toast queue (not a port of shadcn's full reducer machinery - this app only
// needs a shared reactive list + toast()/dismiss(), see Task 18 brief). Toaster.vue renders `toasts`.
const TOAST_LIMIT = 3;
const DEFAULT_DURATION = 4000;
const REMOVE_DELAY_MS = 200;

const state = reactive({ toasts: [] });

let count = 0;
function genId() {
  count += 1;
  return String(count);
}

function remove(id) {
  const index = state.toasts.findIndex((t) => t.id === id);
  if (index !== -1) state.toasts.splice(index, 1);
}

/** Marks a toast (or, with no id, all currently-queued toasts) closed, then removes exactly those
 * toasts once their exit transition would have finished. Captures the target ids up front so a
 * toast queued during the REMOVE_DELAY_MS window (e.g. from another dismiss(), or a fresh toast())
 * is never swept up by this call's delayed removal. */
function dismiss(id) {
  const ids = id === undefined ? state.toasts.map((t) => t.id) : [id];
  state.toasts.forEach((t) => {
    if (ids.includes(t.id)) t.open = false;
  });
  setTimeout(() => {
    ids.forEach(remove);
  }, REMOVE_DELAY_MS);
}

/** @param {{ title?: string, description?: string, variant?: 'default'|'success'|'warning'|'destructive', duration?: number }} [options] */
function toast({ title, description, variant = "default", duration = DEFAULT_DURATION } = {}) {
  const id = genId();
  state.toasts.unshift({ id, title, description, variant, duration, open: true });
  if (state.toasts.length > TOAST_LIMIT) state.toasts.splice(TOAST_LIMIT);
  return { id, dismiss: () => dismiss(id) };
}

export function useToast() {
  return { toasts: state.toasts, toast, dismiss };
}

export { toast, dismiss };
