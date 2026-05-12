# Phase P0 — QA pass 1

**Counts:** 0 critical · 0 major · 0 minor (0 total).
**Recommendation:** ready to advance to P1.

**No defects found. Phase P0 is ready to advance.**

This is the first thorough QA pass on P0. Both work-items in scope (W0.1 — install deps and pnpm scripts; W0.2 — cleanup scaffold and install missing shadcn primitives) meet every acceptance criterion in their briefs. The scaffold is clean, the dep set the rest of the build needs is installed, and the runtime smoke renders the placeholder with no console errors.

---

## Static-check summary

| Check                            | Result | Notes                                                                                 |
| -------------------------------- | ------ | ------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | PASS   | "Lockfile is up to date" — lockfile committed and in sync.                            |
| `pnpm exec tsc --noEmit`         | PASS   | Zero diagnostics.                                                                     |
| `pnpm build`                     | PASS   | Compiled in 1514ms; static pages generated for `/`, `/_not-found`, icon routes.       |
| `pnpm lint` (informational)      | n/a    | Skill specifies not to re-run lint here. Pre-existing baseline confirmed (see Notes). |

### Lint baseline note (informational, NOT a P0 defect)

Three pre-existing lint findings persist from the initial `e3fb34d setup codebase` commit and are explicitly carved out of W0.2's scope by the work-item brief:

- `src/components/ui/carousel.tsx:98` — `react-hooks/set-state-in-effect`
- `src/hooks/use-mobile.ts:14` — `react-hooks/set-state-in-effect`
- `src/hooks/use-toast.ts:18` — `@typescript-eslint/no-unused-vars` (warning)

Confirmed pre-existing via `git log --oneline -- <file>`; all three trace to the initial scaffold commit, predate both P0 work-items, and the W0.2 brief states they are out of scope. Should be addressed by a later cleanup pass, not flagged against P0.

---

## Runtime probe summary

| Work-item | Acceptance criterion                                                                             | Method               | Result | Evidence                                                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------ | -------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W0.1      | `pnpm install` completes without error                                                           | CLI                  | PASS   | "Lockfile is up to date... Done in 693ms".                                                                                                                    |
| W0.1      | `package.json` has `better-sqlite3`, `zod`, `@tanstack/react-table` (runtime)                    | source read          | PASS   | Lines 23, 24, 44 of `package.json`.                                                                                                                           |
| W0.1      | `package.json` has `@types/better-sqlite3`, `vitest`, `tsx` (dev)                                | source read          | PASS   | Lines 55, 64, 67 of `package.json`.                                                                                                                           |
| W0.1      | `package.json` has `seed`, `seed:reset`, `test`, `test:watch` scripts                            | source read          | PASS   | Lines 13–16 of `package.json`.                                                                                                                                |
| W0.1      | Existing scripts (`dev`, `build`, `start`, `lint`, `typecheck`, `format`, `check-format`) intact | source read          | PASS   | Lines 6–12 of `package.json` match the brief verbatim.                                                                                                        |
| W0.1      | `.gitignore` ignores `data/`, `*.db`, `*.db-journal`                                             | source read          | PASS   | Lines 44–46 of `.gitignore`.                                                                                                                                  |
| W0.1      | `pnpm dev` still launches without runtime errors                                                 | Playwright MCP       | PASS   | See screenshot below; zero console errors/warnings.                                                                                                           |
| W0.1      | `pnpm typecheck` passes                                                                          | CLI                  | PASS   | tsc exit 0 with no output.                                                                                                                                    |
| W0.2      | `src/components/demo.tsx` no longer exists                                                       | filesystem inventory | PASS   | `ls src/components/` returns only `theme-provider.tsx` and `ui/`.                                                                                             |
| W0.2      | `src/app/page.tsx` is a one-line placeholder, no Demo import                                     | source read          | PASS   | Renders `<div className="text-muted-foreground p-8">Dashboard (placeholder — built in W4.1)</div>` only. No imports.                                          |
| W0.2      | All required shadcn primitives exist under `src/components/ui/`                                  | filesystem inventory | PASS   | `table`, `dialog`, `form`, `button`, `input`, `textarea`, `select`, `badge`, `dropdown-menu`, `date-picker`, `separator`, `skeleton` all present.             |
| W0.2      | `date-picker.tsx` composes `Calendar` + `Popover`                                                | source read          | PASS   | Composes `Popover`/`PopoverTrigger`/`PopoverContent` + `Calendar mode="single"` per the shadcn composition example.                                           |
| W0.2      | `date-picker.tsx` uses theme tokens — no hex                                                     | grep                 | PASS   | Zero hex matches; uses `text-muted-foreground` token.                                                                                                         |
| W0.2      | `date-picker.tsx` uses `@/` path alias                                                           | source read          | PASS   | Imports from `@/lib/utils`, `@/components/ui/button`, `@/components/ui/calendar`, `@/components/ui/popover`.                                                  |
| W0.2      | `date-picker.tsx` is TypeScript-clean                                                            | tsc                  | PASS   | No diagnostics in tsc run.                                                                                                                                    |
| W0.2      | `pnpm typecheck` passes                                                                          | CLI                  | PASS   | (same as W0.1 row above)                                                                                                                                      |
| W0.2      | `pnpm dev` boots; `/` shows placeholder, no console errors                                       | Playwright MCP       | PASS   | Snapshot shows `Dashboard (placeholder — built in W4.1)`; console has only the standard React DevTools hint and HMR connect log — zero errors, zero warnings. |

---

## Integration-seam probes

P0 produces no entries in `contracts.md`. The contracts file enumerates C1–C8; the earliest producer is W1.1 (P1). There is therefore no integration seam to exercise at this phase.

What P0 sets up for downstream consumers:

- **C2 (DB client)** — `better-sqlite3` + `@types/better-sqlite3` installed and importable. Confirmed via `package.json` and lockfile sync; the actual seam (`src/lib/db.ts`) is W1.1.
- **C1 (Zod schemas)** — `zod` installed and importable. Confirmed via `package.json` and lockfile sync.
- **W4.2's DataTable pattern** — `@tanstack/react-table` installed; `src/components/ui/table.tsx` present.
- **`pnpm seed` / `pnpm seed:reset`** — scripts wired to `tsx src/lib/seed.ts`. The target script doesn't exist yet (W1.2). Running them today fails with "ENOENT src/lib/seed.ts", which is the expected and brief-sanctioned behavior at this phase.

---

## Visual diff vs design source

The W0.2 brief specifies the placeholder string verbatim:

```tsx
<div className="text-muted-foreground p-8">
  Dashboard (placeholder — built in W4.1)
</div>
```

The rendered page (`docs/redesign/phase-P0-qa-screenshots/home-placeholder.png`) shows exactly that text on the warm cream background defined by `--background` in `src/app/globals.css`, with muted foreground color and `p-8` (~32px) padding from the viewport edge. The Next.js dev tools floating button is present but is platform chrome, not page content.

No design source for the placeholder beyond the brief literal — this is intentionally a one-line holding page that W4.1 replaces.

---

## Architectural-rule compliance

| Rule                      | Verdict | Notes                                                                                                                                                                                                                  |
| ------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2 (pnpm)                  | PASS    | All commands invoked via `pnpm`. `pnpm-lock.yaml` and `pnpm-workspace.yaml` preserved.                                                                                                                                 |
| 4 (`@/*` path alias)      | PASS    | `date-picker.tsx` imports use `@/lib/utils`, `@/components/ui/*` only.                                                                                                                                                 |
| 6 (shadcn primitives)     | PASS    | `date-picker.tsx` is in `src/components/ui/`, composes other primitives, contains no app-specific logic.                                                                                                               |
| 7 (theme tokens)          | PASS    | `date-picker.tsx` uses `text-muted-foreground`; zero hex literals. `page.tsx` uses `text-muted-foreground`.                                                                                                            |
| 8 (TS strict)             | PASS    | `tsc --noEmit` clean; no `any` or `// @ts-ignore` introduced in P0 files.                                                                                                                                              |
| 9 (TODO anchor placement) | PASS    | `// TODO: validate room availability` is NOT yet in the codebase — correct, since W2.1 owns it (anchor is P2). Grep returns zero hits. P0 did not prematurely touch `src/app/api/` (the directory does not yet exist). |

---

## Screenshots index

- `docs/redesign/phase-P0-qa-screenshots/home-placeholder.png` — `/` rendered, full-page at default viewport. Shows the placeholder string on the warm-cream themed background; zero console errors/warnings; Next.js dev-tools floating button visible (platform chrome, not page content).

---

## Coverage notes

- All eight runtime acceptance criteria that can be runtime-verified at this phase were verified via Playwright MCP (the `pnpm dev` boot and `/` placeholder render — single navigation covers both because rendering is what proves dev boots successfully).
- The remaining acceptance criteria are static-check or filesystem assertions; verified via CLI (`tsc`, `pnpm build`, `pnpm install --frozen-lockfile`) and source/inventory reads.
- No criterion required deeper Playwright interaction (no forms, no nav, no toasts to drive at P0).
