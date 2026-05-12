# Pet Hotel Workshop — Work Phases

Orchestrator map for building the Pet Hotel Agentic Coding Workshop application. This file is the source of truth for which work-items belong to which phase, what runs in parallel, and what blocks what.

The end product is a self-contained Next.js application that doubles as a teaching artifact for a 60-minute live workshop on agentic coding with GitHub Copilot. The repo must function as a realistic starter codebase and a pedagogical instrument.

---

## Architectural rules

These rules are load-bearing. Every execution agent must honor them.

1. **Read `node_modules/next/dist/docs/` before writing Next.js code.** This is Next.js 16.2.6 with breaking changes vs prior versions. The repo already has `AGENTS.md` warning about this. Heed deprecation notices.
2. **Package manager is pnpm.** Use `pnpm install`, `pnpm dev`, `pnpm seed`. Do not introduce `npm` or `yarn` commands into scripts or docs. Lockfile is `pnpm-lock.yaml`.
3. **App router only.** All routes live under `src/app/`. No `pages/` directory. Server components by default; mark `"use client"` only when a component needs client interactivity.
4. **Path alias is `@/*` → `src/*`.** Imports use `@/lib/...`, `@/components/...`, `@/components/ui/...`, `@/hooks/...`. Never write deep relative imports like `../../../lib/...`.
5. **Validation with Zod at every API boundary.** No untyped `req.body` or `searchParams` reaches business logic. Error responses use `{ error: string, details?: any }`.
6. **shadcn primitives in `src/components/ui/`.** Application components in `src/components/`. Do not edit files under `src/components/ui/` to add app-specific logic — wrap them.
7. **Theme tokens only — no hex.** Use CSS variables already defined in `src/app/globals.css` (`bg-background`, `text-foreground`, `bg-primary`, `bg-accent`, `border-border`, etc.). The theme is intentionally warm cream/terracotta — do not introduce new color tokens.
8. **TypeScript strict.** No `any` unless unavoidable and commented. No `// @ts-ignore`. Zod-inferred types are the source of truth for entity shapes.
9. **No double-booking validation in shipped code.** `POST /api/bookings` and `PATCH /api/bookings/:id` must accept overlapping dates. Leave the literal comment `// TODO: validate room availability` exactly where the check belongs. **This is the live-session anchor — removing or implementing it before W5 is a planning failure.**
10. **No tests for double-booking either.** That's also part of the live session. Tests for the overlap helper do not yet exist; do not write them.
11. **Polished UI is mandatory.** Every page needs loading states, empty states with friendly copy, and Sonner toasts on user actions. The repo will be on screen-share — engagement depends on this.
12. **Idempotent seed.** `pnpm seed` must produce identical state every run. `pnpm seed:reset` drops and rebuilds the DB. SQLite file lives at `./data/pet-hotel.db` (gitignored).
13. **Lazy photo fetch.** Seed leaves `pets.photo_url` NULL. First read (`GET /api/pets/:id` and list endpoints) fetches from Dog CEO (dogs) / TheCatAPI (cats / other fallback) and persists. Treat external API failure gracefully — return the pet with `photo_url: null` and let the UI show a placeholder.
14. **Preserve `AGENTS.md`'s nextjs-agent-rules block.** It sits between `<!-- BEGIN:nextjs-agent-rules -->` and `<!-- END:nextjs-agent-rules -->` markers. Workshop content is appended below it, not in place of it.
15. **No `npm` references in workshop copy.** README, agenda, pocketbook, prompts — all say `pnpm`.
16. **Workshop docs assume the participant knows none of this.** Devs are mid-level engineers seeing this loop for the first time. Prose must explain not just what to type but why it works.

---

## Phase table

| Phase | Delivers                                                                          | Items                  | Mode       |
| ----- | --------------------------------------------------------------------------------- | ---------------------- | ---------- |
| P0    | Dependencies installed, scaffold cleaned, missing shadcn primitives added         | W0.1, W0.2             | parallel   |
| P1    | SQLite schema, types, Zod, idempotent seed                                        | W1.1 → W1.2            | sequential |
| P2    | REST API for all four entities; double-booking validation is a `// TODO` only     | W2.1, W2.2, W2.3, W2.4 | parallel   |
| P3    | App shell (layout, nav, theme toggle, page container)                             | W3.1                   | single     |
| P4    | All four pages built against the shell and APIs                                   | W4.1, W4.2, W4.3, W4.4 | parallel   |
| P5    | Workshop assets — AI instructions, pre-seeded PR branch, docs, pocketbook, README | W5.1, W5.2, W5.3       | parallel   |
| P6    | Runtime smoke test on `pnpm dev`; fix any defects found                           | W6.1                   | single     |

**Dependencies:**

- P1 depends on P0
- P2 depends on P1
- P3 depends on P2 (UI shell wants types from P1, but builds against P2's response shapes)
- P4 depends on P3
- P5 depends on P4 (workshop docs reference final UI behavior)
- P6 depends on P5

Within a phase, items marked `parallel` can execute concurrently in separate sub-agents because their `Files this item creates / edits` sets do not overlap. Items marked `sequential` must wait for the predecessor in the same phase.

---

## Progress checklist

Execution agents flip `- [ ]` to `- [x]` in their own work-item file _and_ mirror that change here. The orchestrator gates phase transitions on this list.

### P0 — Foundation

- [x] W0.1 — Install deps and update pnpm scripts
- [x] W0.2 — Cleanup scaffold and install missing shadcn primitives

### P1 — Data layer

- [x] W1.1 — SQLite client, schema, migration runner, Zod schemas
- [x] W1.2 — Idempotent seed script

### P2 — API routes

- [x] W2.1 — Bookings API (with `// TODO: validate room availability` anchor)
- [x] W2.2 — Pets API with lazy photo fetch
- [x] W2.3 — Owners API
- [x] W2.4 — Rooms API

### P3 — App shell

- [x] W3.1 — Layout, top nav, theme toggle, page container

### P4 — UI pages

- [x] W4.1 — Dashboard (`/`)
- [x] W4.2 — Bookings list + detail (`/bookings`, `/bookings/[id]`)
- [x] W4.3 — Pets list + detail (`/pets`, `/pets/[id]`)
- [x] W4.4 — Rooms list (`/rooms`)

### P5 — Workshop assets

- [x] W5.1 — AI instructions (AGENTS.md update, .github/copilot-instructions.md, .github/prompts/\*)
- [x] W5.2 — Pre-seeded PR branch `pr/add-booking-notes` with three intentional rough edges
- [x] W5.3 — Workshop docs (agenda, prompts, fallback, pocketbook, README)

### P6 — Smoke test

- [x] W6.1 — Playwright walkthrough; fix defects
