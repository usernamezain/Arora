# Arora Optimization, Reliability & UX Upgrade Plan

> **Goal:** Make Arora ultra-fast, accurate at detecting windows and click targets, resilient against infinite error/retry loops, compatible with Gemini & Antigravity CLI/gateway, and smoothly draggable/repositionable in the UI — **without breaking any existing functionality or the existing visual design**.

---

## Non-Negotiable Guardrails
1. **Zero regressions on core features**: Wake word (`Hey Arora`), voice sessions, hands-free & approval modes (`Guard`), human-takeover detection (`input-guard`), multi-language/Hinglish (`languages.js`, `hinglish.js`), and headless CLI must continue passing `npm test`.
2. **Preserve existing UI/UX design system**: Reuse `app/tokens.css`, `app/brand.css`, `app/ui.css`, `app/bar.css`, `app/jiwa.css`, and match `media/*.png` aesthetics (colors, radii, `.win` overrides, spacing, and motion tokens). No unrequested redesigns.
3. **Track everything in `logs.md` & Git**: Every phase logs changes, test results, and git commit hashes in `logs.md`.
4. **Keep secrets out of Git**: `.env` is already in `.gitignore`; never commit API keys.

---

## Phase Overview & Confidence Scores (1–10)

| Phase | Focus | Impact & Reliability Score | Risk |
| --- | --- | --- | --- |
| **Phase 0** | Baseline tests & `.env` dev loading | **9.5 / 10** | Very Low |
| **Phase 1** | Ultra-fast cursor, typing & action pipeline | **9.5 / 10** | Low |
| **Phase 2** | Fast & complete Windows UIA + window detection | **9.0 / 10** | Medium |
| **Phase 3** | Error & retry circuit-breaker (stop infinite loops) | **9.0 / 10** | Low |
| **Phase 4** | Gemini & Antigravity CLI / gateway compatibility | **8.5 / 10** | Medium |
| **Phase 5** | Draggable floating bar & UX polish (design-consistent) | **9.0 / 10** | Low |
| **Phase 6** | Full regression + live `.env` verification | **9.5 / 10** | Very Low |

---

## Detailed Phase Plan

### Phase 0: Baseline, Dependencies & `.env` Support — **Score: 9.5 / 10**
**Problem:** Testing with an API key currently requires pasting it into the UI or setting shell env vars every session.
- **Actions:**
  1. Run `npm ci` and establish baseline `npm test` pass count.
  2. Add lightweight `.env` parsing in `scripts/start.js` (dev launcher only, zero new dependencies) so `GEMINI_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `OPENSKY_CUSTOM_BASE_URL`, `OPENSKY_CUSTOM_API_KEY`, etc. load automatically from `.env` when running `npm start`.
  3. Verify `app/providers.js` (`takeProviderEnvironment`) continues stripping keys from child app processes.
- **Done when:** `npm test` passes and `npm start` picks up `.env` keys cleanly.

---

### Phase 1: Ultra-Fast Cursor, Typing & Execution — **Score: 9.5 / 10**
**Root Cause:**
- `app/main.js` (L1869–1936) forces `humanPath()` on Windows even when `config.slow` is `false`: **120–700 ms** per move + overshoot/settle (`>= 70 ms`) + `settleBeforeClick()` (**45–100 ms**) + blocking `await delay(240)` + `35 ms` overlay pulse + `55 ms` post-step delay (**~500 ms–1.1 s wasted per click**).
- `app/input-guard.js` (`typeWindowsText`) sleeps `15 ms` per character.
- `app/controls/guard.js` (`after()`) waits `120 ms` to re-capture if the first post-action frame matches.

**Changes:**
1. **`app/main.js` & `app/motion.js`**:
   - Use `humanPath()` only when `config.slow` is enabled; in default fast mode, use a crisp 2–3 frame direct move (`~16–24 ms` total) with minimal settle (`10 ms`).
   - Make the Windows click `pulse` overlay non-blocking (trigger `mark(pulse)` and clear via `setTimeout` instead of `await delay(240)`).
   - Trim default post-step delay (`55 ms` -> `15–20 ms` when `!config.slow`).
2. **`app/input-guard.js`**:
   - Reduce per-character typing delay in `typeWindowsText` from `15 ms` to `2–4 ms` (or fast `SendInput` batching for safe ASCII chunks while still verifying window focus).
3. **`app/controls/guard.js`**:
   - Keep `after()` verification intact, reducing redundant settle wait where safe (`120 ms` -> `60 ms` in fast mode).
- **Done when:** Multi-step clicks/typing feel near-instant while `config.slow` still uses `humanPath` and `test/motion.test.js` + `test/input-guard.test.js` pass.

---

### Phase 2: Fast & Accurate Window & Click-Point Detection — **Score: 9.0 / 10**
**Root Cause:**
- `app/controls/windows.js` (`Walk()`): `Read()` calls `Hit(x, y)` (`WindowFromPoint` + `AutomationElement.FromPoint` + `Covers()`) on **every single control** during tree traversal, burning the `600 ms` / `512`-node budget before reaching inner/lower UI elements. `Role()` also skips `ListItem`, `TreeItem`, `DataItem`, and clickable custom elements.
- `app/desktop-state.js`: `findWindow()` returns `null` when multiple windows match (`candidates.length === 1`), and `windowsBackend.list()` skips owned top-level windows (`next(h, 4)`).

**Changes:**
1. **`app/controls/windows.js`**:
   - Remove per-element `Hit(x, y)` + `Covers()` from `Walk()` (use fast bounding-box clipping against the root window rect during `Walk()`, and keep full `Hit(x, y)` + `Probe(x, y)` for the actual target right before clicking).
   - Expand `Role()` to include `ListItem`, `TreeItem`, `DataItem`, and named elements supporting `InvokePattern` / `SelectionItemPattern`.
   - Tune `Walk()` node budget (`512` -> `1500` with faster traversal) so dense apps (Chrome, VS Code, Explorer) expose all visible controls well under `300 ms`.
2. **`app/desktop-state.js`**:
   - Update `findWindow()` to select the frontmost (first in Z-order) match when multiple windows match, instead of failing with `null`.
   - Review `next(h, 4)` filtering so legitimate owned dialogs/tool windows aren't invisible when active.
- **Done when:** UIA snapshots complete in `< 250 ms` on Chrome/VS Code/Explorer, detect list/tree/tab items accurately, and `test/windows-controls.test.js` + `test/desktop-state` pass.

---

### Phase 3: Error & Retry Circuit-Breaker (Stop Infinite Loops) — **Score: 9.0 / 10**
**Root Cause:**
- In hands-free mode (`reviewMode() === "never"`), `execute()` in `app/main.js` (L2005–2130) catches `Changed` and step errors and feeds `failedStep()` / `recoverChange()` back to the model with **no cap on consecutive failures**. Models can nudge `(x, y)` by >5 px to bypass `guard.js` `repeats()` and loop for **20–40 rounds**.

**Changes:**
1. **`app/main.js`**:
   - Track `errorStreak` and `changedStreak` per task/turn in hands-free mode.
   - Cap consecutive failures/stale-target retries (e.g., max **3** consecutive failed/changed steps) and exit cleanly with a clear, actionable status message (`"Paused · Could not complete step after retries"`), rather than spinning for 20–40 rounds.
2. **`app/controls/guard.js`**:
   - Widen `repeats()` / region-cooldown detection slightly or track repeated failed actions on the same target/intent so nudging by 6 px doesn't bypass the guard.
   - Handle UIA timeout/unavailable snapshots gracefully by falling back to screenshot coordinates instead of throwing a retryable error loop.
- **Done when:** Unreachable or failing targets stop cleanly after <= 3 attempts; `test/control-guard.test.js` and `test/recover.test.js` pass.

---

### Phase 4: Gemini & Antigravity CLI / Gateway Compatibility — **Score: 8.5 / 10**
**Root Cause:**
- Model IDs in `app/ai.js`, `app/providers.js`, and `app/gemini-wire.js` (e.g., `gemini-4-live`, `gemini-3.8-live`, `gemini-4-neon`) and endpoint/gateway handling may not match active Google AI Studio / Gemini Live / Antigravity CLI or OpenAI-compatible gateway endpoints/models.

**Changes:**
1. **Audit & Fix Gemini (`app/ai.js`, `app/providers.js`, `app/gemini.js`, `app/gemini-wire.js`, `app/openai.js`)**:
   - Verify current working Gemini Live & Gemini HTTP model IDs against the user's `.env` key, add/update valid model IDs while preserving existing aliases/tests, and improve error surfacing (`openingFailure` / `trouble.js`) so exact API/model errors aren't swallowed into generic messages.
2. **Audit & Fix Antigravity CLI / Custom Gateway (`app/vercel.js`, `app/gateway-url.js`, `app/connections.js`, `app/headless/cli.js`)**:
   - Check how Antigravity CLI / local or custom OpenAI-compatible gateway connects (headers, base URL normalization, tool-calling format, vision payload).
   - Ensure `inspectServer()` and `CustomGateway` work cleanly with local/CLI gateways.
- **Done when:** Both Gemini (Live + HTTP) and Antigravity CLI/gateway execute a live command end-to-end cleanly.

---

### Phase 5: UI/UX Enhancements (Design-Consistent) — **Score: 9.0 / 10**
**Root Cause:**
- `app/bar.css` (L16–22) only sets `-webkit-app-region: drag` on `#command img` (28x28 icon), making it hard/impossible to drag the bar while speaking (`.listening`) or from the bar body.
- `app/bar-bounds.js` does not persist the user's chosen bar position across restarts, and lacks quick placement/docking options.

**Changes (Strictly using `tokens.css`, `brand.css`, `bar.css`, `ui.css`):**
1. **Full Bar Dragging**:
   - Make non-interactive bar regions (`#command`, `#words`, `#wave`, `#rec`) draggable (`-webkit-app-region: drag`), keeping interactive controls (`#prompt`, buttons, `#gear`, `#stop`, `#mic`) as `no-drag`.
2. **Position Persistence & Quick Placement**:
   - Persist `BarBounds` user-dragged coordinates (`barPosition`) in `preferences.json` so Arora stays where the user placed it.
   - Add subtle, design-matched quick-placement / reset-position control in bar settings (e.g., Top Center, Top Left/Right, Bottom Center) using existing `.win` / `--radius-control` / `--color-fill` styles.
3. **Voice / Status UX Polish**:
   - Ensure speaking/listening state transitions stay smooth, readable, and consistent with `media/floating-bar.png` and `media/dashboard-dark.png`.
- **Done when:** User can drag the bar smoothly in idle and listening states, position persists across restarts, and all existing UI tests/screenshots remain visually consistent.

---

### Phase 6: Final Verification & Regression Suite — **Score: 9.5 / 10**
- Run full `npm test` (`node --test`), `npm run smoke`, and targeted live checks using `.env`.
- Log final results and git commit hash in `logs.md`.

---

## Arora v2 Upgrades (Phases 7–10)

### Phase 7: Fix Notepad Typing & Post-Click Focus Settling — **Score: 9.5 / 10**
- **Root Cause to Fix:** Clicking into Notepad (Windows 11 `RichEditD2DPT` / tabbed editor) and immediately pasting/typing can fail if the click lands slightly before focus settles or if `paste` (`Ctrl+V`) fires before the editor accepts input.
- **Plan:**
  1. Ensure `click` -> `type` in the same batch gives Windows UIA/Notepad a brief focus settle (`35 ms`) and verifies the foreground window before `paste()` / `typeWindowsText()`.
  2. Ensure `open("notepad")` + `type` focuses the editor area cleanly.

### Phase 8: AI-Only Installed App Indexer (`app/app-index.js`) — **Score: 9.5 / 10**
- **Design Recommendation:** Instead of an extra visible window (which could steal focus), index all installed `.exe`, Start Menu `.lnk`, `App Paths`, and UWP apps in the background into `userData/app-index.json` once at startup.
- **How AI Uses It:** Upgrade `open` / `commands.js` so the AI can resolve and launch *any* installed app by fuzzy name in `< 2 ms` without opening Windows Search (`Win` key) or clicking around.

### Phase 9: 7-Day Background Memory Manager (`app/memory-store.js`) — **Score: 9.0 / 10**
- **Design Recommendation:** Persist task summaries, launched apps, and completed actions (no passwords, raw keystrokes, or sensitive clipboard data) in `userData/memory.json` with automatic 7-day pruning (`max 500` entries) and a clear/toggle option in Settings.
- **How AI Uses It:** `observe()` includes a compact recent-memory summary so Arora remembers context across days and restarts without bloating tokens.

### Phase 10: Dedicated Bottom Speech Card + Blur-Text Animation (`app/pulse.html`, `app/pulse.css`, `app/pulse.js`) — **Score: 9.0 / 10**
- **Design Recommendation:** Upgrade the existing non-focusable `pulse` window into a sleek **Bottom-Center Speech Card** (matching `tokens.css` Glass/Neon finish) dedicated to Arora's spoken replies with smooth blur-to-sharp text reveal, keeping the top bar/notch clean and dedicated strictly to `Listening`, `Clicking`, and `Typing` status without text juggling.

### Phase 11: Keyboard-First Shortcut Mastery — **Score: 9.5 / 10**
- Added local spoken shortcuts (`close tab`, `close this tab`, `tab band karo`, `save file`, `select all`, `find on page`, `reopen tab`) in [app/shortcuts.js](app/shortcuts.js) and updated [app/gemini-wire.js](app/gemini-wire.js) so Gemini prefers instant shortcuts over clicking menus.

### Phase 12: AI Superpower Tools (`get_time`, `list_windows`, `open_settings`, `search_files`, `launch_app`) — **Score: 9.5 / 10**
- Added [app/file-search.js](app/file-search.js) and 5 new validated actions in [app/commands.js](app/commands.js) & [app/main.js](app/main.js) for instant local time, window listing, Windows/Arora settings opening, millisecond file search + File Explorer reveal, and AI-only installed app launching.
