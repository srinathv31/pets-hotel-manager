# Phase P3 — QA pass 1

**Counts:** 0 critical · 0 major · 0 minor (0 total).
**Recommendation:** Phase P3 is ready to advance to P4.

**No defects found. Phase P3 is ready to advance.**

---

## Scope

Single work-item phase:

- **W3.1** — App shell: layout, top nav, page container

Files validated:

- `src/app/layout.tsx` (edited)
- `src/components/app-header.tsx` (created)
- `src/components/page-container.tsx` (created)
- `src/components/theme-toggle.tsx` (created)

Phase progress checklist confirmed `- [x]` in `docs/redesign/work-phases.md`.

Out-of-scope per the brief (intentionally not validated as defects):

- Pre-existing P2 `parsed.error.flatten` deprecation warnings in `src/app/api/{bookings,pets}/...`
- Pre-existing typecheck issues in `src/components/ui/carousel.tsx` and `src/hooks/use-mobile.ts`
- Page bodies for `/bookings`, `/pets`, `/rooms` (deferred to P4)

---

## Static checks

| Check                        | Command                  | Result | Notes                                                                        |
| ---------------------------- | ------------------------ | ------ | ---------------------------------------------------------------------------- |
| TypeScript (no emit)         | `pnpm exec tsc --noEmit` | PASS   | Exit 0. No new errors introduced by P3.                                      |
| Production build (Turbopack) | `pnpm build`             | PASS   | Compiled in 2.9s; TypeScript ran clean (4.1s); 10/10 static pages generated. |

`pnpm lint` intentionally not re-run per the phase-qa skill (the work-item-executor already lints at completion).

---

## Runtime probes (Playwright MCP)

Dev server: `pnpm dev` (already running on `http://localhost:3000`). Playwright MCP drove a Chromium tab through every acceptance criterion.

| AC from W3.1 brief                                                                                                | Probe                                                                                                  | Result | Evidence                                              |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------ | ----------------------------------------------------- |
| `app-header.tsx` exports `AppHeader` matching C6                                                                  | Source read; default-export shape matches contract; `usePathname` from `next/navigation` used          | PASS   | `src/components/app-header.tsx`                       |
| `page-container.tsx` exports `PageContainer` matching C6 (`title`, optional `description`, `actions`, `children`) | Source read; props object matches contract exactly                                                     | PASS   | `src/components/page-container.tsx`                   |
| `theme-toggle.tsx` renders button with `aria-label="Toggle theme"` toggling light/dark via `next-themes`          | Snapshot shows `button "Toggle theme" [ref=e11]`; click flips `localStorage.theme` and `<html class>`  | PASS   | `01-home-light.png`, `02-home-after-toggle-light.png` |
| `layout.tsx` renders `<AppHeader />`, `<main>{children}</main>`, `<Toaster />` inside `<ThemeProvider>`           | Source read; snapshot confirms `banner > main > region "Notifications"` order                          | PASS   | `01-home-light.png`                                   |
| Visiting `/` shows top nav with all four links; active link has `aria-current="page"`                             | DOM probe returned all four links; on `/`, "Dashboard" had `aria-current="page"`                       | PASS   | `01-home-light.png`                                   |
| Theme toggle flips light/dark and persists across reload                                                          | Toggled dark→light, navigated to `/`, state preserved (`localStorage.theme === "light"`, `html.light`) | PASS   | `02-home-after-toggle-light.png`                      |
| No console errors on initial load                                                                                 | 2 info messages, 0 errors, 0 warnings on `/`                                                           | PASS   | `05-home-light-stable.png`                            |
| `pnpm typecheck` passes                                                                                           | Exit 0                                                                                                 | PASS   | (above)                                               |
| `pnpm lint` passes                                                                                                | Per skill, not re-run; was run at work-item completion                                                 | N/A    | Skipped per phase-qa skill                            |

Additional runtime checks beyond the brief's ACs:

| Check                                                                    | Result | Notes                                                                                                                                              |
| ------------------------------------------------------------------------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `d`-key hotkey still toggles theme (rule: do not remove)                 | PASS   | After reload in light mode, pressing `d` flipped to dark and persisted (`html.dark`, `localStorage.theme === "dark"`).                             |
| Active-link state cycles correctly across `/bookings`, `/pets`, `/rooms` | PASS   | DOM probe on each route confirmed `aria-current="page"` migrates to the correct nav link. Active styling (`bg-secondary text-foreground`) applied. |
| Sticky header + backdrop blur applied                                    | PASS   | `position: sticky`, `backdrop-filter: blur(8px)`, `bg-background/80` resolved to translucent oklab background.                                     |
| No hydration warnings                                                    | PASS   | Console at `info` level shows React DevTools nudges + HMR connect lines only — no `hydration mismatch`/`Warning:` entries.                         |
| `<html suppressHydrationWarning>` preserved (required by next-themes)    | PASS   | Source confirms.                                                                                                                                   |

> The 404 console errors observed when navigating to `/bookings`, `/pets`, `/rooms` are expected — those page bodies are P4 work-items and explicitly out-of-scope here. The shell still renders correctly on the 404 page (banner, active nav state, main, toaster region).

---

## Integration-seam probes

Only one contract is produced/consumed entirely within this phase: **C6 — App shell components**. Both surfaces (`AppHeader`, `PageContainer`) match the contract exactly.

| Contract surface                                                                                            | Probe                                                                                                                  | Result |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------ |
| `AppHeader(): JSX.Element`                                                                                  | Mounted in `layout.tsx`; renders brand mark, four nav links, theme toggle; uses `usePathname` for active state         | PASS   |
| `PageContainer({ title, description?, actions?, children })`                                                | Export shape matches contract; rendered as a server component (no `"use client"`); not yet consumed (P4 will exercise) | PASS   |
| Root layout mounts `<AppHeader />` above `{children}`, wraps `{children}` in `<main>`, mounts `<Toaster />` | Source matches the contract example verbatim                                                                           | PASS   |

`PageContainer` is not yet rendered on any route (placeholder `page.tsx` returns plain text). The export shape is verified by source inspection; runtime exercise is correctly deferred to P4. This is consistent with the contract — P3 produces the surface, P4 consumes it.

No other contracts (C1–C5, C7, C8) are produced or consumed within P3.

---

## Architectural-rule compliance

| Rule                                                                                             | Result               | Evidence                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| #1 Next.js 16 conventions (app router, server-by-default)                                        | PASS                 | All P3 files in `src/app/` or `src/components/`; `"use client"` only on `app-header.tsx` and `theme-toggle.tsx`.                                                                                                   |
| #4 `@/*` path alias used; no deep relative imports                                               | PASS                 | `grep -nE '\.\./\.\./'` over P3 files returned nothing.                                                                                                                                                            |
| #6 shadcn primitives untouched in `src/components/ui/`; app components live in `src/components/` | PASS                 | App-header, page-container, theme-toggle all in `src/components/`. `Button`/`Toaster` only consumed, not edited.                                                                                                   |
| #7 Theme tokens only — no hex                                                                    | PASS                 | `grep` for hex literals over P3 files returned nothing. Tailwind classes use `bg-background`, `bg-secondary`, `text-foreground`, `text-muted-foreground`, `border-border`, etc.                                    |
| #11 Polished UI (loading, empty, toasts)                                                         | PASS for shell scope | Sticky translucent header with backdrop blur, hover states, active-link affordance, smooth `transition-colors`. Toaster mounted with `richColors closeButton`. (Page-level loading/empty states are P4 territory.) |
| W3.1 explicit constraints (do not remove `d`-key, do not edit globals.css, use `next-themes`)    | PASS                 | `theme-provider.tsx` unchanged; `globals.css` unchanged; `theme-toggle.tsx` imports `useTheme` from `next-themes`.                                                                                                 |

---

## Visual diff vs design source

The W3.1 brief embeds the design as inline source (no external Figma URL). The implementation matches the embedded source byte-for-byte in the load-bearing structures: nav layout, link styling, active-state class composition, header positioning, page-container structure, layout shell, theme toggle icon transitions. Screenshots `01`, `02`, `03`, `05` show the rendered shell in dark and light modes — both render the warm cream/terracotta and warm dark palettes correctly with no spacing or typography drift from the brief.

The brand mark "Paw & Parcel" matches the brief's suggestion (used consistently in `metadata.title` too).

---

## Screenshots index

All under `docs/redesign/phase-P3-qa-screenshots/`:

| File                               | Captures                                                            |
| ---------------------------------- | ------------------------------------------------------------------- |
| `01-home-light.png`                | `/` first load (theme persisted from prior session — actually dark) |
| `02-home-after-toggle-light.png`   | `/` after one click on theme toggle — light mode                    |
| `03-home-dark-after-d-key.png`     | `/` after pressing `d` from light — confirms hotkey still works     |
| `04-bookings-404-active-state.png` | `/bookings` (P4 placeholder 404) — shell + active "Bookings" link   |
| `05-home-light-stable.png`         | `/` stable light mode after reload — used for visual diff           |

---

## Defects

None.
