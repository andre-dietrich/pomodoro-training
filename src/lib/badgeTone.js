// shadcn-vue-Migration: Ersatz für .badge--success/warning/danger aus base.css, 1:1 auf die
// bestehenden Design-Tokens gebrückt (siehe src/styles/tailwind.css @theme-Mapping). Gemeinsame
// Utility statt Duplikat, da mehrere Views/Komponenten dieselben drei Töne für Status-/
// Schwierigkeits-/Bewertungs-Badges brauchen.
const BADGE_TONE_BASE = "rounded-full px-2";

export const BADGE_TONE = {
  success: `${BADGE_TONE_BASE} bg-success-bg border-success-border text-success`,
  warning: `${BADGE_TONE_BASE} bg-warning-bg border-warning-border text-warning`,
  danger: `${BADGE_TONE_BASE} bg-danger-bg border-danger-border text-danger`,
};
