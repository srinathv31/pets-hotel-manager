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
