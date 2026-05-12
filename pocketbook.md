# Paw & Parcel — Agentic Coding Pocketbook

## The Core Loop

```
┌──────┐    ┌────────┐    ┌──────────┐    ┌────────┐
│ Plan │ -> │ Revise │ -> │ Implement│ -> │ Review │
└──────┘    └────────┘    └──────────┘    └────────┘
                   ^                            │
                   └────────────────────────────┘
```

Repeat until the review finds nothing. Never skip Plan.

## The 5 Key Prompts

**Plan** (agent mode)

```
Before you write code, propose a plan: which files you'll touch,
the algorithm, edge cases, and what tests you'll add.
End with "Approve to implement, or tell me what to change."
```

**Revise** (agent mode)

```
You missed [edge case]. Revise the plan to address it.
```

**Implement** (agent mode)

```
Looks good. Implement the plan.
After implementation, run pnpm test and report results.
```

**Review your own diff** (agent mode)

```
/review-this-diff
```

**PR review** (agent mode) — same `/review-this-diff`, run on the PR branch.

## Principles

1. Always ask for a plan first.
2. Revise the plan before implementing.
3. Never trust the first plan — name the edge cases out loud.
4. Review your own diff before opening the PR.
5. Use a second window for parallel work.

## Parallel Recipe

Open a second Copilot window in the same repo. Assign it a non-overlapping
slice of work (e.g. UI while you handle API). Each window owns its files.
Approve the second window's plan before it implements — plans are cheap,
merge conflicts are not.

## Pointers

- **Project context:** `AGENTS.md` (rules the AI follows in this repo)
- **Prompt library:** `.github/prompts/` (slash commands for reviews, etc.)
- **Full agenda:** `docs/session-1-agenda.md`
- **Prompt scripts:** `docs/session-1-prompts.md`
- **Workshop recording:** _[link placeholder — Sri adds before session]_
