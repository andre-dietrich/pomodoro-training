<script setup>
import ToastProvider from "./ToastProvider.vue";
import ToastViewport from "./ToastViewport.vue";
import Toast from "./Toast.vue";
import ToastTitle from "./ToastTitle.vue";
import ToastDescription from "./ToastDescription.vue";
import ToastClose from "./ToastClose.vue";
import { useToast } from "./use-toast.js";

const { toasts, dismiss } = useToast();
</script>

<template>
  <ToastProvider>
    <Toast
      v-for="item in toasts"
      :key="item.id"
      :variant="item.variant"
      :open="item.open"
      :duration="item.duration"
      @update:open="(open) => !open && dismiss(item.id)"
    >
      <div class="grid gap-1">
        <ToastTitle v-if="item.title">{{ item.title }}</ToastTitle>
        <ToastDescription v-if="item.description">{{ item.description }}</ToastDescription>
      </div>
      <ToastClose />
    </Toast>
    <ToastViewport />
  </ToastProvider>
</template>
