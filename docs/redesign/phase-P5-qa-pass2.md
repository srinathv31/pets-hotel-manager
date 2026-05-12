# Phase P5 — QA pass 2

**Counts:** 2 prior defects resolved · 0 still broken · 0 partially fixed · 0 new defects.
**Recommendation:** Phase P5 ready to advance.

---

## Fix-pass verification

| ID | Origin pass | Source fix verified | Runtime verified | Status |
| --- | --- | --- | --- | --- |
| D1 | pass 1 | `README.md:10` now reads `see the [pnpm install guide](https://pnpm.io/installation) (or run \`corepack enable\` if Node 20+ is already installed); verify with \`pnpm --version\`` — no `npm install -g pnpm` present. Grep for literal `\bnpm install\b` and `\bnpm run\b` across all five W5.3-scoped files returns zero matches. | Static-only defect; no browser surface to drive. Confirmed no regression on the surrounding page (dashboard and README render cleanly via Playwright). | FIXED |
| D2 | pass 1 | `AGENTS.md:74–91` now contains a triple-backtick fenced block at lines 76–89 enclosing the directive. `Present a plan. Wait for approval. Then implement.` is present inside the fence at line 79. The `<!-- BEGIN:nextjs-agent-rules -->...<!-- END:nextjs-agent-rules -->` markers are intact at lines 1–7. The trailing sentence `This last line matters — it's the instruction that primes the AI to behave the way the workshop teaches.` is present at line 91 after the closing fence. | Static-only defect; no browser surface to drive. Confirmed no regression — Playwright shows the app routes unaffected. | FIXED |

---

## Regression smoke

| Check | Result | Notes |
| --- | --- | --- |
| `pnpm exec tsc --noEmit` (main) | PASS | Clean; no new errors. |
| `pnpm exec prettier --check AGENTS.md README.md` | PASS | Both files Prettier-clean after fix. |
| `git branch --list 'pr/*'` | PASS | `pr/add-booking-notes` present. |
| `git log -1 --format=%H pr/add-booking-notes` | PASS | HEAD is `4cee8bd41073918d0b26dc59dbb6637bd249a68e` — branch untouched. |
| `.github/copilot-instructions.md` untouched | PASS | File content verified; plan-mode directive, AGENTS.md reference, and shadcn / Zod / date-fns guidance all intact. |
| `.github/prompts/review-this-diff.prompt.md` untouched | PASS | `mode: agent` frontmatter present; content unchanged. |
| `.github/prompts/write-pr-description.prompt.md` untouched | PASS | `mode: agent` frontmatter present; content unchanged. |
| Dashboard `/` — smoke screenshot | PASS | Title "Paw & Parcel — Pet Hotel Manager", layout renders. No console errors. |
| `/pets/pet-001` on main — no W5.2 spill | PASS | Page renders "Biscuit" profile with booking history only; no "Upcoming stays" section present. 0 console errors. |

---

## Smoke pass screenshots

| File | What it shows |
| --- | --- |
| `docs/redesign/phase-P5-qa-pass2-screenshots/dashboard-smoke.png` | Dashboard on main — brand, nav, arrivals table. Confirms no regression after D1/D2 fixes. |
| `docs/redesign/phase-P5-qa-pass2-screenshots/pet-detail-main.png` | `/pets/pet-001` on main — no "Upcoming stays" card, no W5.2 spill; layout intact. |

---

## No new defects found.

All surfaces inspected during the smoke pass were clean. The D1 and D2 fixes are scoped to documentation files and have no runtime rendering surface — the smoke screenshots confirm that the surrounding app pages are unaffected.
