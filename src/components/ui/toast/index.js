import { cva } from "class-variance-authority";

export { default as ToastProvider } from "./ToastProvider.vue";
export { default as ToastViewport } from "./ToastViewport.vue";
export { default as Toast } from "./Toast.vue";
export { default as ToastTitle } from "./ToastTitle.vue";
export { default as ToastDescription } from "./ToastDescription.vue";
export { default as ToastClose } from "./ToastClose.vue";
export { default as Toaster } from "./Toaster.vue";
export { useToast, toast } from "./use-toast.js";

export const toastVariants = cva(
  "group pointer-events-auto relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-md border p-4 pr-8 shadow-lg transition-all data-[swipe=cancel]:translate-x-0 data-[swipe=end]:translate-x-[var(--reka-toast-swipe-end-x)] data-[swipe=move]:translate-x-[var(--reka-toast-swipe-move-x)] data-[swipe=move]:transition-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[swipe=end]:animate-out data-[state=closed]:fade-out-80 data-[state=closed]:slide-out-to-right-full data-[state=open]:slide-in-from-top-full data-[state=open]:sm:slide-in-from-bottom-full",
  {
    variants: {
      variant: {
        default: "border-border bg-background text-foreground",
        success:
          "border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success)]",
        warning:
          "border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning)]",
        destructive:
          "border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-border)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);
