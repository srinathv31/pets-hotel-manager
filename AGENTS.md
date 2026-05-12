<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

## Project overview

Paw & Parcel is a small Next.js app for running a boutique pet hotel. It tracks owners, pets, rooms, and bookings. The app is the working artifact for a live workshop on agentic coding — the codebase is intentionally clean and one feature (room availability validation) is intentionally missing as a teaching anchor.

## Tech stack

- Next.js 16 (App Router)
- React 19
- TypeScript strict
- Tailwind 4
- shadcn/ui
- better-sqlite3
- Zod
- react-hook-form
- @tanstack/react-table
- sonner
- date-fns
- Package manager: **pnpm**

## How to run

```bash
pnpm install
pnpm seed
pnpm dev
```

Open `http://localhost:3000`.

## Project structure

| Path                 | Contents                                                                  |
| -------------------- | ------------------------------------------------------------------------- |
| `src/app/`           | Next.js App Router pages and root layout                                  |
| `src/app/api/`       | REST API route handlers (bookings, pets, owners, rooms)                   |
| `src/components/`    | Application-level components (header, page container, feature components) |
| `src/components/ui/` | shadcn/ui primitives — do not add app logic here                          |
| `src/lib/`           | Shared utilities: DB client, queries, Zod schemas, API helpers            |
| `src/lib/schema.sql` | SQLite schema — single source of truth for the DB                         |
| `src/lib/seed.ts`    | Idempotent seed script (`pnpm seed`)                                      |
| `src/hooks/`         | React hooks used by client components                                     |
| `docs/`              | Workshop documentation, redesign work-items, and contracts                |

## Coding conventions

- TypeScript strict; no `any` without comment.
- Server components by default; opt into `"use client"` only for interactivity.
- Validate every API boundary with Zod. Errors return `{ error: string, details?: any }`.
- Use `@/...` path alias (no `../../..`).
- Theme tokens only — no hex; reference CSS vars in `globals.css`.
- Naming: kebab-case files; PascalCase components; camelCase functions and props.
- Use Sonner toasts on user-visible actions (success and error).

## Database conventions

- Schema lives in `src/lib/schema.sql`. The workshop regenerates the DB from seed; treat the schema as the single source of truth.
- For real deployments, migrations would live in `src/lib/migrations/` — do not invent that directory while only the workshop schema exists.
- Snake-case columns map to camelCase TS via `src/lib/queries.ts` row-mapper helpers.

## Testing conventions

- Vitest. Colocate as `*.test.ts` next to the unit under test.
- Focus on business logic (overlap detection, date arithmetic) — not framework code.
- Tests for the room-availability check are part of the live workshop. Do not write them ahead of time.

## Working with AI on this codebase

```
When asked to do something, default to plan mode.
Present a plan. Wait for approval. Then implement.

The plan should:
- Name the files you intend to touch.
- Describe the data flow or algorithm in 3–6 sentences.
- Call out edge cases by name (transition days, empty inputs, race conditions, etc.).
- List the tests you would add.
- End with: "Approve to implement, or tell me what to change."

After approval, implement. After implementation, run lint, typecheck, and any
relevant tests, and report what you did concisely.
```

This last line matters — it's the instruction that primes the AI to behave the way the workshop teaches.
