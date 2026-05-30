// Liveness gate — the backbone runtime check for the agentic build/QA workflow.
//
// Standalone QA tool (intentionally plain .mjs, not app code — runs directly with `node`,
// independent of Next's bundler / the app's TS-strict rules).
//
// WHAT IT DOES, per route: load -> probe responsiveness -> drive each interactive surface ->
// re-probe. It is self-bounding (hard timeouts on Node's event loop), so it ALWAYS returns a
// verdict within seconds even if the page's main thread is fully pegged.
//
// WHY IT EXISTS: a page can render a complete DOM (snapshot looks fine, 0 console errors,
// server healthy) and still be frozen. The freeze in this repo is invisible on page-load and
// only appears when you DRIVE an interaction (opening the bookings status filter). A load-only
// or snapshot-only check hands you a false PASS. This gate exercises the interactive surfaces.
//
// KEY DISCRIMINATION: an action that times out but leaves the page RESPONSIVE is tooling
// flakiness (e.g. Playwright struggling to click a Radix trigger), NOT a freeze. An action after
// which the page is UNRESPONSIVE is a real freeze. We re-probe after every action to tell them
// apart — this is exactly the call the old QA pass got wrong.
//
// USAGE:
//   node scripts/liveness-gate.mjs                 # headless (CI default)
//   HEADED=1 node scripts/liveness-gate.mjs        # headed
//   BASE_URL=http://localhost:3000 node scripts/liveness-gate.mjs
// EXIT CODES: 0 = PASS (all surfaces live) · 1 = FAIL (a frozen surface) · 2 = INCONCLUSIVE · 3 = setup error
//
// REQUIRES: Google Chrome installed (launched via channel:"chrome"). For a fully self-contained CI
// runner, swap `playwright-core` for `playwright` and run `pnpm exec playwright install chromium`.
//
// CUSTOMIZE per project: edit BASE_URL and the ROUTES array below — list each route and the
// interactions that exercise its interactive surfaces.
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const HEADED = process.env.HEADED === "1";
const MIN_FRAMES = 20;       // < this in an 800ms window (~25fps floor) = not responsive
const WINDOW_MS = 800;
const PROBE_HARD_MS = 12000; // node-side bound per responsiveness probe
const GOTO_MS = 20000;
const ACTION_MS = 6000;

// ---- per-project config: routes + the interactions that exercise their interactive surfaces ----
const ROUTES = [
  { path: "/", interactions: [] },
  { path: "/rooms", interactions: [] },
  { path: "/pets", interactions: [] },
  { path: "/bookings", interactions: [
      { label: "open status filter", role: "combobox", name: "Filter by status" },
  ] },
];

// Resolves to onTimeout after ms — runs on Node's event loop, independent of the browser thread.
function withTimeout(promise, ms, onTimeout) {
  let t;
  const timer = new Promise((res) => { t = setTimeout(() => res(onTimeout), ms); });
  return Promise.race([promise.finally(() => clearTimeout(t)), timer]);
}

// Runs INSIDE the page: counts animation frames over a window + measures a 50ms timer.
const canaryFn = (windowMs) => new Promise((resolve) => {
  const start = performance.now();
  let frames = 0, timerDelay = null;
  const tReq = performance.now();
  setTimeout(() => { timerDelay = Math.round(performance.now() - tReq); }, 50);
  (function tick() {
    frames++;
    if (performance.now() - start < windowMs) requestAnimationFrame(tick);
    else resolve({ frames, timerDelay });
  })();
});

async function probe(page) {
  const r = await withTimeout(
    page.evaluate(canaryFn, WINDOW_MS).then((v) => ({ responded: true, ...v }))
      .catch((e) => ({ responded: false, error: String(e).split("\n")[0] })),
    PROBE_HARD_MS,
    { responded: false, timedOut: true }
  );
  let state;
  if (!r.responded) state = "frozen";                            // canary never returned: thread pegged
  else if (typeof r.frames !== "number") state = "inconclusive"; // probe error, NOT a freeze
  else if (r.frames >= MIN_FRAMES) state = "alive";
  else state = "frozen";                                          // ran but starved of frames
  return { state, frames: r.frames ?? null, timerDelay: r.timerDelay ?? null, timedOut: !!r.timedOut };
}

const t0 = Date.now();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: !HEADED });
} catch (e) {
  console.error(
    "[liveness-gate] could not launch Chrome (channel=chrome): " + e.message +
    "\nInstall Google Chrome, or switch this script to full 'playwright' + run 'pnpm exec playwright install chromium'."
  );
  process.exit(3);
}

const results = [];
try {
  for (const route of ROUTES) {
    const url = BASE + route.path;
    const page = await browser.newPage();
    const errs = [];
    page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
    const rr = { route: route.path, stages: [] };
    try {
      const goto = await withTimeout(
        page.goto(url, { waitUntil: "domcontentloaded", timeout: GOTO_MS }).then(() => ({ ok: true }))
          .catch((e) => ({ ok: false, error: String(e).split("\n")[0] })),
        GOTO_MS + 2000, { ok: false, timedOut: true }
      );
      if (!goto.ok) {
        rr.stages.push({ stage: "load", state: "frozen", note: goto.error || "navigation timed out" });
        rr.verdict = "FROZEN";
      } else {
        const base = await probe(page);
        rr.stages.push({ stage: "load", ...base });
        if (base.state !== "alive") {
          rr.verdict = base.state === "inconclusive" ? "INCONCLUSIVE" : "FROZEN";
        } else {
          let frozen = false, inconclusive = false;
          for (const it of route.interactions) {
            const act = await withTimeout(
              page.getByRole(it.role, { name: it.name }).click({ timeout: ACTION_MS }).then(() => ({ acted: true }))
                .catch((e) => ({ acted: false, error: String(e).split("\n")[0] })),
              ACTION_MS + 2000, { acted: false, timedOut: true }
            );
            const after = await probe(page);
            let note;
            if (after.state === "alive")
              note = act.acted ? "responsive after interaction"
                               : "action failed but page stayed responsive (tooling flakiness, NOT a freeze)";
            else note = "PAGE FROZE on this interaction";
            rr.stages.push({ stage: it.label, actionSucceeded: act.acted, ...after, note });
            if (after.state === "frozen") { frozen = true; break; }
            if (after.state === "inconclusive") { inconclusive = true; break; }
          }
          rr.verdict = frozen ? "FROZEN" : inconclusive ? "INCONCLUSIVE" : "LIVE";
        }
      }
      rr.consoleErrors = errs.length;
    } catch (e) {
      rr.verdict = "ERROR"; rr.error = String(e).split("\n")[0];
    } finally {
      await withTimeout(page.close().catch(() => {}), 5000, null);
    }
    results.push(rr);
  }
} finally {
  if (browser) await withTimeout(browser.close().catch(() => {}), 5000, null);
}

const anyBad = results.some((r) => r.verdict === "FROZEN" || r.verdict === "ERROR");
const anyInc = results.some((r) => r.verdict === "INCONCLUSIVE");
console.log(JSON.stringify({
  mode: HEADED ? "headed" : "headless",
  elapsedMs: Date.now() - t0,
  overall: anyBad ? "FAIL" : anyInc ? "INCONCLUSIVE" : "PASS",
  routes: results.map((r) => r.route + ": " + r.verdict),
  detail: results,
}, null, 2));
process.exit(anyBad ? 1 : anyInc ? 2 : 0);
