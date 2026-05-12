# Paw & Parcel — Pet Hotel Manager

Paw & Parcel is a fictional pet-hotel management system: bookings, pet profiles, owner records, and room inventory in a single Next.js app. It also doubles as the teaching artifact for a 60-minute live workshop on **agentic coding with GitHub Copilot** — participants clone this repo, get it running, and then build a real feature with AI assistance during the session.

---

## Prerequisites

- **Node 20+** — `node --version` should print `v20.x` or higher
- **pnpm 9+** — see the [pnpm install guide](https://pnpm.io/installation) (or run `corepack enable` if Node 20+ is already installed); verify with `pnpm --version`
- **Git** — `git --version` to verify

---

## Setup

```bash
git clone <repo-url>
cd pets-hotel-manager
pnpm install
pnpm seed
pnpm dev
# open http://localhost:3000
```

The first `pnpm seed` populates a local SQLite database at `./data/pet-hotel.db`. Re-running `pnpm seed` is safe — it is idempotent. To wipe and rebuild: `pnpm seed:reset`.

---

## Verify checklist

Run through these three checks before the workshop call. If any fail, see **Troubleshooting** below.

- [ ] Dashboard at `/` shows at least one "Today's arrivals" row
- [ ] `/pets` shows a grid of pet cards (photos may take a few seconds on first load)
- [ ] `/bookings` shows 20 rows

---

## Troubleshooting

**`better-sqlite3` build failure on install**
The native module needs a C++ compiler.

- macOS: `xcode-select --install`, then `pnpm install` again.
- Windows: install [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (select "Desktop development with C++"), then `pnpm install` again.

**Photos don't load**
Pet photos are fetched lazily from public APIs (Dog CEO / TheCatAPI) on first read. If you are offline, a placeholder image renders instead — this is expected behaviour and will not affect the workshop.

**Port 3000 is already in use**

```bash
PORT=3001 pnpm dev
# then open http://localhost:3001
```

**Dashboard shows no arrivals**
The seed probably hasn't run. Stop the dev server, run `pnpm seed`, then `pnpm dev` again.

---

## Pre-session homework

Complete these before the workshop call so you arrive ready to code:

1. Clone the repo and run `pnpm install && pnpm seed && pnpm dev`.
2. Confirm all three items in the **Verify checklist** above are green.
3. Install the [GitHub Copilot extension](https://marketplace.visualstudio.com/items?itemName=GitHub.copilot) in VS Code and sign in.
4. Confirm **agent mode** is available: open Copilot Chat, click the pencil icon, and check that "Agent" appears in the mode selector.
5. Read the one-page `pocketbook.md` from the repo root — it contains the five prompts you'll use live.

---

## During the workshop

Keep `pocketbook.md` open in a separate window — every prompt you'll need is there, copy-pasteable. The full session agenda is in `docs/session-1-agenda.md` if you want to follow along with the instructor's script.
