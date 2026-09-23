import { cva } from "class-variance-authority";

export { default as Alert } from "./Alert.vue";
export { default as AlertTitle } from "./AlertTitle.vue";
export { default as AlertDescription } from "./AlertDescription.vue";

/* §56 legacy pre-Task-19 banner variants, ported to shadcn Alert with token colours (no new tokens):
   "caution" is the non-blocking Pain 3-4 state, same amber tone as "warning". "critical" reuses the
   danger tokens. "info" is new (neutral accent-tinted), "success" keeps the achievement-moment shadow. */
export const alertVariants = cva(
  "relative w-full rounded-lg border p-4 [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:h-4 [&>svg]:w-4 [&>svg+div]:translate-y-[-3px] [&:has(svg)]:pl-11",
  {
    variants: {
      variant: {
        info: "border-border bg-surface text-foreground [&>svg]:text-primary",
        success:
          "border-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_15%,var(--color-surface))] text-[var(--color-success)] shadow-md [&>svg]:text-[var(--color-success)]",
        warning:
          "border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning)] [&>svg]:text-[var(--color-warning)]",
        caution:
          "border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning)] [&>svg]:text-[var(--color-warning)]",
        critical:
          "border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-border)] [&>svg]:text-[var(--color-danger-border)]",
      },
    },
    defaultVariants: {
      variant: "info",
    },
  },
);
