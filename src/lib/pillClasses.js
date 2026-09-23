// shadcn-vue-Migration: Ersatz für .chip/.chip--active/.tab/.tab--active aus base.css, 1:1 auf die
// bestehenden Design-Tokens gebrückt (siehe src/styles/tailwind.css @theme-Mapping). Gemeinsame
// Utility statt Duplikat (mehrere Views/Komponenten brauchen dieselbe Pill-Optik für Filter-Chips
// und Tab-artige Umschalter).
export const PILL = "shrink-0 whitespace-nowrap rounded-full border bg-muted px-3 py-1 text-sm text-muted-foreground transition-transform duration-100 active:scale-[0.96] motion-reduce:transition-none [scroll-snap-align:start]";
export const PILL_ACTIVE = "border-primary text-primary font-semibold";
export const TAB_PILL = "gap-1 shrink-0 whitespace-nowrap rounded-full border bg-muted px-4 py-2 text-sm font-medium text-muted-foreground transition-transform duration-100 active:scale-[0.96] motion-reduce:transition-none [scroll-snap-align:start]";
export const TAB_PILL_ACTIVE = "border-primary bg-primary text-primary-foreground font-semibold";
