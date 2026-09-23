<script setup>
// Task 20 (Spec §3.1): fullscreen layout for "flow" routes (Training, Onboarding, Assessment) - no
// SidebarNav/BottomNav, just a sticky top bar (close/back + optional title/actions) above the
// routed view. The flow-up/flow-down page transition for entering/leaving a flow lives in App.vue,
// wrapped around this layout's own mount/unmount - not duplicated here.
import { getCurrentInstance } from "vue";
import { useRouter } from "vue-router";
import { Button } from "@/components/ui/button";
import { X, ChevronLeft } from "@lucide/vue";

const props = defineProps({
  back: { type: Boolean, default: false },
  closeTo: { type: String, default: "/" },
});
const emit = defineEmits(["close"]);

const router = useRouter();
const instance = getCurrentInstance();

// Task 20 fix round 1: a caller that listens for `close` takes over entirely - it decides whether/
// when to navigate itself. Only navigate here by default, when nobody's listening. (A route that wants
// a leave-confirm guards it itself - /training does so via onBeforeRouteLeave in TrainingView.vue.)
// `instance.vnode.props` (not useAttrs()/$attrs) is used because a declared emit's `onClose`
// listener is stripped from attrs by Vue precisely because it's a component event, not a
// fallthrough attribute - $attrs would never show it even when a parent does listen.
function handleClose() {
  emit("close");
  const hasCloseListener = instance?.vnode.props?.onClose != null;
  if (!hasCloseListener) {
    router.push(props.closeTo);
  }
}
</script>

<template>
  <div class="flow-layout">
    <header class="flow-layout__bar">
      <Button type="button" variant="ghost" size="icon" @click="handleClose">
        <component :is="back ? ChevronLeft : X" aria-hidden="true" />
        <span class="sr-only">{{ back ? $t("common.back") : $t("common.close") }}</span>
      </Button>
      <div class="flow-layout__title">
        <slot name="title" />
      </div>
      <div class="flow-layout__actions">
        <slot name="actions" />
      </div>
    </header>
    <main class="flow-layout__main">
      <router-view />
    </main>
  </div>
</template>

<style scoped>
.flow-layout {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

.flow-layout__bar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  padding-top: calc(env(safe-area-inset-top) + var(--space-2));
}

.flow-layout__title {
  min-width: 0;
  text-align: center;
  font-weight: var(--font-weight-semibold);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.flow-layout__actions {
  display: flex;
  justify-content: flex-end;
}

.flow-layout__main {
  flex: 1;
  padding-bottom: var(--space-4);
}
</style>
