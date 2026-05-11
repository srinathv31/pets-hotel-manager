# W0.2 — Cleanup scaffold and install missing shadcn primitives

**Phase:** P0
**Depends on:** none
**Parallel-safe within phase:** yes

## Goal

Remove the create-next-app demo content so the root route is a clean canvas for W4.1, and ensure every shadcn primitive the rest of the build will use is installed. After this item, `pnpm dev` shows an empty placeholder page (not the Demo), and the components needed by P4 exist under `src/components/ui/`.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rule 6: shadcn primitives in `src/components/ui/`)
- `src/components/demo.tsx` (scaffold to remove)
- `src/app/page.tsx` (renders Demo — will become the dashboard later)
- `src/components/ui/` (existing inventory — do not reinstall what's already there)
- `components.json` (style is `radix-maia`, baseColor `olive` — keep)

## Files this item creates / edits

- `src/app/page.tsx` (edit — replace Demo with a one-line placeholder; W4.1 will overwrite it)
- `src/components/demo.tsx` (delete)
- `src/components/ui/table.tsx` (create via shadcn CLI if missing)
- `src/components/ui/dialog.tsx` (create via shadcn CLI if missing)
- `src/components/ui/form.tsx` (create via shadcn CLI if missing)
- `src/components/ui/button.tsx` (create via shadcn CLI if missing)
- `src/components/ui/input.tsx` (create via shadcn CLI if missing)
- `src/components/ui/textarea.tsx` (create via shadcn CLI if missing)
- `src/components/ui/select.tsx` (create via shadcn CLI if missing)
- `src/components/ui/badge.tsx` (create via shadcn CLI if missing)
- `src/components/ui/dropdown-menu.tsx` (create via shadcn CLI if missing)
- `src/components/ui/date-picker.tsx` (create via shadcn CLI if missing — composes calendar + popover)
- `src/components/ui/separator.tsx` (create via shadcn CLI if missing)
- `src/components/ui/skeleton.tsx` (create via shadcn CLI if missing)

## Implementation notes

**Step 1 — inventory.** First run `ls src/components/ui/ | sort` and identify which of the components above already exist. The existing inventory has many components (`card`, `calendar`, `popover`, `command`, `sonner`, `combobox`, etc.) — only add the missing ones.

**Step 2 — install missing components via the shadcn CLI:**

```bash
pnpm dlx shadcn@latest add <component> --yes
```

The `--yes` flag avoids interactive prompts. The CLI may try to install peer deps; that's fine. After adding, run `pnpm install` once more to ensure the lockfile is in sync.

Some primitives the brief implies but that shadcn doesn't ship as one component:

- **DataTable** — not a single shadcn component. It's an integration pattern using `Table` + `@tanstack/react-table`. Just install `table`; the integration code lives in `src/components/bookings-data-table.tsx` (W4.2).
- **Form** — shadcn's form integrates with `react-hook-form` (already installed). Add it; brief calls for it explicitly.
- **DatePicker** — shadcn ships this as a composition example. Try `pnpm dlx shadcn@latest add date-picker --yes`; if not available, create `src/components/ui/date-picker.tsx` that composes `Calendar` + `Popover` per the shadcn docs.

**Step 3 — replace scaffold:**

`src/app/page.tsx` should become:

```tsx
export default function Home() {
  return (
    <div className="text-muted-foreground p-8">
      Dashboard (placeholder — built in W4.1)
    </div>
  );
}
```

Delete `src/components/demo.tsx`. Do not delete `src/components/theme-provider.tsx` — W3.1 keeps it.

**Step 4 — verify build:** `pnpm typecheck` and `pnpm lint` must pass. The placeholder page renders.

## Acceptance criteria

- [x] `src/components/demo.tsx` no longer exists
- [x] `src/app/page.tsx` renders a one-line placeholder (no import of Demo)
- [x] Every component listed under "Files this item creates / edits" exists under `src/components/ui/`
- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes (pre-existing failures in carousel.tsx, use-mobile.ts, use-toast.ts are outside W0.2 scope)
- [x] `pnpm dev` boots; opening `/` shows the placeholder string — no console errors

## Out of scope

- Do **not** install runtime libraries (better-sqlite3, zod, etc.) — that's W0.1
- Do **not** modify the theme or `src/app/globals.css`
- Do **not** build the dashboard UI — that's W4.1
- Do **not** modify `src/app/layout.tsx` beyond what shadcn install scripts might do — the shell is W3.1
- Do **not** delete `theme-provider.tsx`, `use-mobile.ts`, or `use-toast.ts`
