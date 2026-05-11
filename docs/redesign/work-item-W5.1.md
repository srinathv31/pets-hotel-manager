# W5.1 — AI instructions: AGENTS.md, Copilot instructions, prompt files

**Phase:** P5
**Depends on:** P4 complete (final UI behavior is referenced in copy)
**Parallel-safe within phase:** yes (with W5.2, W5.3)

## Goal

Wire up the AI-context layer that primes Copilot (and Claude Code, for any participant who uses it) to behave the way the workshop teaches: plan first, wait for approval, then implement. After this item, GitHub Copilot Chat reads `agents.md` automatically via its symlinked-instructions file, and `.github/prompts/` exposes two reusable prompt commands for the live demo.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rule 14 — preserve nextjs-agent-rules block)
- `AGENTS.md` (current contents — has the nextjs-agent-rules block only)
- `CLAUDE.md` (one line: `@AGENTS.md`)
- `src/lib/queries.ts`, `src/app/api/`, `src/components/` (to write accurate convention copy)
- The "agents.md content" and ".github/copilot-instructions.md content" sections of the build spec

## Files this item creates / edits

- `AGENTS.md` (edit — append workshop content below the existing nextjs-agent-rules block)
- `.github/copilot-instructions.md` (create)
- `.github/prompts/write-pr-description.prompt.md` (create — placeholder; Sri will replace with his existing one)
- `.github/prompts/review-this-diff.prompt.md` (create)
- `CLAUDE.md` (no change — keeps `@AGENTS.md`)

## Implementation notes

### `AGENTS.md` (edit, do not replace)

Preserve the existing nextjs-agent-rules block exactly:

```markdown
<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->
```

Append the following sections below it (use `##`-level headings since the block above uses `#`):

1. **## Project overview** — One paragraph: "Paw & Parcel is a small Next.js app for running a boutique pet hotel. It tracks owners, pets, rooms, and bookings. The app is the working artifact for a live workshop on agentic coding — the codebase is intentionally clean and one feature (room availability validation) is intentionally missing as a teaching anchor."

2. **## Tech stack** — bullet list: Next.js 16 (App Router), React 19, TypeScript strict, Tailwind 4, shadcn/ui, better-sqlite3, Zod, react-hook-form, @tanstack/react-table, sonner, date-fns. Package manager: **pnpm**.

3. **## How to run** — `pnpm install`, `pnpm seed`, `pnpm dev`, open `http://localhost:3000`.

4. **## Project structure** — table of `src/app/`, `src/app/api/`, `src/components/`, `src/components/ui/`, `src/lib/`, `src/lib/schema.sql`, `src/lib/seed.ts`, `src/hooks/`, `docs/` — one line each.

5. **## Coding conventions:**
   - TypeScript strict; no `any` without comment.
   - Server components by default; opt into `"use client"` only for interactivity.
   - Validate every API boundary with Zod. Errors return `{ error: string, details?: any }`.
   - Use `@/...` path alias (no `../../..`).
   - Theme tokens only — no hex; reference CSS vars in `globals.css`.
   - Naming: kebab-case files; PascalCase components; camelCase functions and props.
   - Use Sonner toasts on user-visible actions (success and error).

6. **## Database conventions:**
   - Schema lives in `src/lib/schema.sql`. The workshop regenerates the DB from seed; treat the schema as the single source of truth.
   - For real deployments, migrations would live in `src/lib/migrations/` — do not invent that directory while only the workshop schema exists.
   - Snake-case columns map to camelCase TS via `src/lib/queries.ts` row-mapper helpers.

7. **## Testing conventions:**
   - Vitest. Colocate as `*.test.ts` next to the unit under test.
   - Focus on business logic (overlap detection, date arithmetic) — not framework code.
   - Tests for the room-availability check are part of the live workshop. Do not write them ahead of time.

8. **## Working with AI on this codebase** (THE CRITICAL SECTION):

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

### `.github/copilot-instructions.md`

Brief — ~10 lines. Copilot reads this automatically:

```markdown
# Pet Hotel — Copilot Instructions

This is Paw & Parcel, a Next.js + SQLite app for a boutique pet hotel. It is the working artifact for a workshop on agentic coding.

**Always default to plan mode.** When asked to add or change a feature, propose a plan first, naming the files you would touch and the edge cases you'd consider. Wait for the human to approve or revise before writing code.

For project conventions, tech stack, database, testing, and naming rules, read [`../AGENTS.md`](../AGENTS.md) — that file is the source of truth.

When implementing UI, use the shadcn primitives in `src/components/ui/`. When validating API input, use Zod. When working with dates, use `date-fns`.

If you find yourself about to skip the plan step because the task feels small — pause. The workshop is teaching the value of the loop. Plan, then implement.
```

### `.github/prompts/write-pr-description.prompt.md`

Sri will provide / port his existing prompt. For the workshop, ship a sensible default that matches the brief's intent:

```markdown
---
mode: agent
description: Write a clear PR description for the staged or branch diff.
---

Write a pull-request description for the changes on the current branch versus `main`.

Inspect the diff. The description must include:

1. **Summary** — one to three sentences explaining what changed and why.
2. **Implementation notes** — bullet points highlighting non-obvious decisions.
3. **Test plan** — a checklist of how you verified the change works.
4. **Out of scope** — anything intentionally not addressed.

Format as markdown. Match the project's conventions in `AGENTS.md`. Keep it tight — no marketing copy.
```

### `.github/prompts/review-this-diff.prompt.md`

Used in the PR-review segment of the live session. The diff is whatever the participant has open (the pre-seeded PR for the demo, or their own work).

```markdown
---
mode: agent
description: Review the current diff as a senior engineer would.
---

Review the diff between the current branch and `main` as if a senior engineer wrote it. Look for:

- **Correctness** — bugs, missing null checks, off-by-one errors, dead code paths.
- **Accessibility** — interactive elements that aren't keyboard-reachable, missing labels, missing alt text, color-only signals.
- **Performance** — unnecessary client-side filtering of large datasets, N+1 fetches, render thrash.
- **Code quality** — unclear names, dense functions that should be split, leaked abstractions, missing type narrowing.
- **Tests** — what's tested, what isn't, and what edge cases the existing tests miss.

Output: a numbered list grouped by category. For each issue, name the file and line, describe the problem in one sentence, and suggest the fix in one sentence.

If the diff looks clean, say so explicitly and call out what you liked.
```

> Both prompt files use the `mode: agent` frontmatter — that's the GitHub Copilot prompt-file convention as of 2025–2026.

### `CLAUDE.md`

Already contains `@AGENTS.md` on a single line. **Do not modify.** Claude Code's case-insensitive resolver picks it up.

## Acceptance criteria

- [ ] `AGENTS.md` still contains the original nextjs-agent-rules block, unmodified
- [ ] `AGENTS.md` has new sections for project overview, tech stack, run instructions, structure, coding conventions, DB conventions, testing conventions, and the plan-mode directive
- [ ] The plan-mode directive contains the words "Present a plan. Wait for approval. Then implement."
- [ ] `.github/copilot-instructions.md` exists, is ≤ 200 words, references `AGENTS.md`, and contains the plan-mode directive
- [ ] `.github/prompts/write-pr-description.prompt.md` exists with `mode: agent` frontmatter
- [ ] `.github/prompts/review-this-diff.prompt.md` exists with `mode: agent` frontmatter
- [ ] `CLAUDE.md` is unchanged (still `@AGENTS.md`)
- [ ] `pnpm format` produces no diff after running

## Out of scope

- Do **not** add an `.cursorrules` or other AI vendor config — Copilot + Claude Code are the only assistants the workshop targets
- Do **not** add MCP server config — out of scope for session 1
- Do **not** rename `AGENTS.md` to `agents.md` — case stays uppercase to avoid git case-conflict on Linux
- Do **not** include the live-feature spec (overlap rules) in `AGENTS.md` — that's the workshop's reveal, not a permanent rule
