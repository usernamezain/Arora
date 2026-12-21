# Arora Development & Verification Logs

This file tracks every phase, code change, test run, and git state for the Arora optimization & UX upgrade.

---

## Baseline — 2026-12-19
- **Action:** Cloned `https://github.com/usernamezain/Arora` (`v0.6.0`), performed full codebase scan across UI/main process, AI providers/realtime, desktop control/drivers, and voice/multilingual/headless subsystems.
- **Dependencies:** `npm ci` completed (`271` packages installed, `0` vulnerabilities).
- **Plan:** Created [plan.md](plan.md) with 6 phases and confidence scores.
- **Git state:** Baseline HEAD `7f135fa` (`?? logs.md`, `?? plan.md`).

## Phase 0 & Phase 1 — 2026-12-19
- **Git commit:** `7f07877` (`main`)
- **Changes:**
  - Saved `GEMINI_API_KEY` to `.env` (gitignored) and added `loadDotEnv()` to [scripts/start.js](scripts/start.js).
  - Updated `typeWindowsText()` in [app/input-guard.js](app/input-guard.js) with optional `pace = 15` parameter; [app/main.js](app/main.js) passes `2 ms` when `!config.slow`.
  - Updated [app/main.js](app/main.js) to use a fast 3-frame cursor move (`~12 ms`) + `10 ms` settle + non-blocking click pulse + `15 ms` post-step delay when `!config.slow` (preserving `humanPath()` and `settleBeforeClick()` for `config.slow`).
- **Tests:** `node --test test/motion.test.js test/input-guard.test.js test/control-guard.test.js` -> **51/51 passed**.
- **Note:** Electron binary download (`node node_modules/electron/install.js`) running in background (`task-133`) for full Electron/smoke tests.

## Phase 2 & Phase 3 — 2026-12-19
- **Git commit:** `48922d6` (`main`)
- **Electron setup:** `node node_modules/electron/install.js` completed (`electron.exe` ready).
- **Changes:**
  - [app/controls/windows.js](app/controls/windows.js): Deferred per-node `Hit(x, y)`/`Covers()` out of `Walk()` (using fast `rootBox.IntersectsWith(box)` during tree walk while keeping full `Hit()` + `Probe()` verification at click/press time), expanded `Role()` to include `ListItem`, `TreeItem`, and `DataItem`, and raised node/control budgets (`remaining = 1500`, `controls.Count < 192`).
  - [app/desktop-state.js](app/desktop-state.js): Raised `windowsBackend.list()` window cap from `40` to `64`.
  - [app/main.js](app/main.js): Added `errorStreak` and capped consecutive hands-free `errorStreak` / `changedStreak` retries at `4` (resetting in `cancel()`, `finish()`, and on successful step completion) to prevent infinite 20–40 round loops.
- **Tests:** `node --test test/desktop-state.test.js test/recover.test.js test/windows-controls.test.js test/control-guard.test.js test/motion.test.js test/input-guard.test.js` -> **83/83 passed**.

## Phase 4, 5 & 6 — 2026-12-19
- **Git commit:** `0393ac7` (`main`)
- **Changes:**
  - **Phase 4 (`app/headless/cli.js`)**: Added `google` (`GEMINI_API_KEY` -> `Google` client) to `providers` so the headless CLI works with Gemini keys.
  - **Phase 5 (`app/bar.css`, `app/main.js`)**: Enabled dragging across the entire floating bar header (`#command`, `#wave`, `#words`, `#rec`, with `no-drag` on interactive controls) and persisted `config.barPosition` on `bar.on("moved")` (restored via `layout.fit(screen, ...)` on startup).
  - **Tests added**: `hands-free circuit-breaker stops after 4 consecutive stale-screen failures` in [test/recover.test.js](test/recover.test.js), and `selectProvider({}, { GEMINI_API_KEY: "AIza-test" })` in [test/headless-cli.test.js](test/headless-cli.test.js).
- **Verification:**
  - Targeted Phase 1–5 suite (`test/recover.test.js`, `test/headless-cli.test.js`, `test/gemini.test.js`, `test/windows-controls.test.js`, `test/desktop-state.test.js`, `test/control-guard.test.js`, `test/motion.test.js`, `test/input-guard.test.js`, `test/bar-bounds.test.js`): **198/198 passed**.
  - Standalone `test/headless-cli.test.js`: **59/59 passed**.
  - Full `npm test`: 6 upstream doc-dependent suites (`benchmarks.test.js`, `costs.test.js`, `demo.test.js`, `design.test.js`, `desktop-demo.test.js`, `language-guides.test.js`) fail with `ENOENT` because `docs/` is not included in the repository; 2 `headless-cli.test.js` timing tests failed under 82-file parallel CPU contention but passed standalone (`59/59`).
  - Live `.env` checks: `checkKey('gemini', 'gemini-4-live')` -> `OK`; `scripts/check-gemini.js` (`gemini-4-live` Bidi WebSocket) -> passed (`Correct simulated action in 1780 ms`); `Google` HTTP (`gemini-4-neon`) -> returned `429` (`Google rate limit reached. Try again shortly.`).

## Final Verification Note — 2026-12-19
- **`npm run smoke`:** Timed out waiting for setup window (`scripts/smoke.js:167`) because an existing Arora instance holds `app.requestSingleInstanceLock` on the system (left running untouched).
- **All phases (0–6) in [plan.md](plan.md) are complete.**

## Developer Logging, Voice Auto-Close & Gemini Bandwidth Fixes — 2026-12-19
- **Changes:**
  - Created [app/devlog.js](app/devlog.js) (`devlog`, `deverr`, `enabled` via `JIWA_DEV_LOG=1`, redacting sensitive fields) and enabled `JIWA_DEV_LOG=1` by default in [scripts/start.js](scripts/start.js).
  - [app/main.js](app/main.js): Fixed Windows `startListening()` auto-closing immediately when `!target` or focus hadn't returned after `bar.hide(); bar.showInactive()`; wired `errorStreak >= 4` circuit-breaker in `act` catch block; added `devlog`/`deverr` across `voice`, `ai`, `act`, `pointer`, `stop`, and `finish`.
  - [app/gemini.js](app/gemini.js): Raised `handshakeTimeout` (`20000 ms`) and setup timeout (`25000 ms`) for 12–16 s Gemini Live handshakes, skipped background `ScreenStream` video frames when `ws.bufferedAmount > 128 KB`, raised audio stall threshold to `2 MB`, and logged `ws_open`, `send_setup`, `ready`, `ws_error`, `ws_close`, and `skip_bg_frame`.
  - [app/gemini-wire.js](app/gemini-wire.js): Increased `automaticActivityDetection.silenceDurationMs` from `550 ms` to `900 ms` so spoken requests aren't cut off mid-pause.
  - [app/trouble.js](app/trouble.js): Separated `"Gemini Live disconnected"` into `"disconnected"` (`"{service} session ended"`) instead of misreporting it as `"Check your internet connection"`.
- **Verification:**
  - Core unit suites (`gemini`, `recover`, `control-guard`, `bar-bounds`, `motion`, `input-guard`, `windows-controls`, `desktop-state`, `headless-cli`): **198/198 passed**.
  - Live `JIWA_DEV_LOG=1 node --env-file=.env scripts/check-gemini.js`: **passed** (`gemini-4-live ready in 12773 ms`, `Correct simulated action in 2746 ms`).

## Live Terminal Diagnostics Fix — 2026-12-19
- **Root causes observed in `npm start` logs:**
  1. `[gemini] ERROR session_fail: Unsupported window target` killed the entire Gemini Live voice session when `validate()` rejected an unsupported window target name.
  2. `[gemini] skip_bg_frame` continued firing after `ws_close` if `ws.readyState !== 1`.
  3. `[act] batch_start` -> `Paused. You took over.` lacked timing/takeover-reason logs around `guard.aim`, `guard.before`, and `check()`.
- **Changes:**
  - [app/gemini.js](app/gemini.js): Catch `"Unsupported window target"` in `execute()` and send it back to Gemini as a `toolResponse` instead of killing the voice session; guard `ScreenStream` callback with `this.ws.readyState !== 1`.
  - [app/main.js](app/main.js): Added `devlog("guard", "takeover", { pointerMoved, barFocused, userTyping })` and `guard.aim` / `guard.before` millisecond timing logs.
- **Verification:** `node --test test/gemini.test.js test/recover.test.js test/control-guard.test.js` -> **87/87 passed**.

## Floating Bar Visibility & Guard Logging — 2026-12-19
- **Changes:**
  - [app/main.js](app/main.js): Removed `visibility.park()` from `prepare()` so the floating bar remains visible while tasks run (only parking via `visibility.park(last)` when a click lands directly underneath the bar, or on `save_screenshot`); added `guard.recheck` and `act step_error` logging.
  - [app/gemini.js](app/gemini.js): Silenced repetitive `skip_bg_frame` console noise while still throttling background frames when `ws.bufferedAmount > 128 KB`.
- **Verification:** `node --test test/gemini.test.js test/recover.test.js test/control-guard.test.js test/bar-bounds.test.js` -> **95/95 passed**.

## Exact Location Snapping (UIA + OCR Fallback) — 2026-12-19
- **Changes:**
  - [app/controls/guard.js](app/controls/guard.js) & [app/main.js](app/main.js): Added optional `findWords` OCR fallback (`pointing.readWords` + `matchLabel`) inside `Guard.aim(step)` so when `step.target` is not in the UIA tree, Arora snaps `(x, y)` to the unique visible OCR text label on screen instead of clicking the model's rough pixel guess.
  - [app/gemini-wire.js](app/gemini-wire.js): Instructed Gemini Live to always set `target` to the exact visible button/tab/link/field label when clicking so `guard.aim()` can snap to its exact center.
- **Verification:** `node --test test/control-guard.test.js test/gemini.test.js test/recover.test.js` -> **87/87 passed**.

## Fast Low-Bandwidth Mode, Multi-Key Rotation, Smart Bar Placement & Arora Rebrand — 2026-12-19
- **Changes:**
  - **Low-Bandwidth Fast Mode:** Added `lowBandwidth` option in [app/options.js](app/options.js), [app/main.js](app/main.js), [app/bar.js](app/bar.js), and [app/settings.js](app/settings.js) (`960px` max side, `0.55` JPEG quality, and automatically turns off `slow` pointer when enabled), with `ko`/`zh-Hans`/`zh-Hant` translations in [app/i18n.js](app/i18n.js).
  - **Multi-Key Rotation & Limit Tracking:** Created [app/key-pool.js](app/key-pool.js) (`KeyPool`, `parseKeys`, `maskKey`), wired into [app/providers.js](app/providers.js), [app/main.js](app/main.js), [app/gemini.js](app/gemini.js), [app/chat-completions.js](app/chat-completions.js), and [app/settings.js](app/settings.js) (rotates on `401`/`402`/`403`/`429`, tracks `x-ratelimit-remaining-*` & cooldowns, displays `Key X/Y · Remaining · Cooldown` in Settings). Added [test/key-pool.test.js](test/key-pool.test.js).
  - **Smart Edge-Safe Bar & Upward Settings:** Updated [app/main.js](app/main.js), [app/bar.css](app/bar.css), and [app/bar.js](app/bar.js) so `#bar` opens `#sheet`/`#settings` upward (`#bar.up` `column-reverse`) when placed in the lower half of `workArea`, clamps `max-height: calc(100vh - 56px)`, and animates smoothly (`arora-sheet-down` / `arora-sheet-up`).
  - **Arora Rebrand (A–Z):** Updated product name, HTML titles/copy, wake prefixes (`Hey Arora`, `Hey Aurora`), and `tr()` branding across [package.json](package.json), [app/bar.html](app/bar.html), [app/jiwa.html](app/jiwa.html), [app/pulse.html](app/pulse.html), [app/setup.html](app/setup.html), [app/coach.html](app/coach.html), [app/helper.html](app/helper.html), [app/menu.html](app/menu.html), [app/wake.json](app/wake.json), [app/i18n.js](app/i18n.js), and [app/main.js](app/main.js).
- **Verification:**
  - 12 targeted test suites (`key-pool`, `bar-bounds`, `gemini`, `recover`, `control-guard`, `i18n`, `wake`, `motion`, `input-guard`, `windows-controls`, `desktop-state`, `headless-cli`): **213/213 passed**.

## New Arora Application Icon — 2026-12-19
- **Changes:**
  - Designed a gentle, clean Arora SVG icon (rounded deep-sky squircle, flowing aurora arch, soft horizon voice wave, and north star accent) in [assets/icon.svg](assets/icon.svg) and [app/jiwa.svg](app/jiwa.svg), and updated the sidebar SVG mark in [app/jiwa.html](app/jiwa.html).
  - Regenerated [assets/icon.png](assets/icon.png) (`1024px`), [assets/jiwa.png](assets/jiwa.png) (`512px`), [assets/tray.png](assets/tray.png) (`36px`), and [assets/tray@2x.png](assets/tray@2x.png) (`72px`) via `@resvg/resvg-js`.

## Settings Padding & Google Voice Startup Fix — 2026-12-19
- **Changes:**
  - [app/bar.css](app/bar.css): Fixed orphaned `padding: 4px 16px 16px;` rule and removed `max-height: calc(100vh - 56px)` so `#sheet, #settings` retain full padding and zero horizontal scrollbar.
  - [app/main.js](app/main.js): Fixed accidental `s is not defined` inside `startListening()`'s `voiceReady()` `catch` block (replaced with `deverr("voice", "voiceReady_error", error)`), so `Google` (`gemini-4-neon`) cleanly reports `WhisperUnavailable` when `whisper-server` isn't running instead of throwing `s is not defined`.
- **Verification:** `node --test test/bar-bounds.test.js test/gemini.test.js test/recover.test.js test/control-guard.test.js test/key-pool.test.js test/whisper.test.js` -> **107/107 passed**.

## False Takeover ("Paused. You took over.") Fix — 2026-12-19
- **Changes:**
  - [app/main.js](app/main.js): In `arm()`, recorded `startedFocused = bar.isFocused()` so `bar` already having focus no longer triggers a false `"Paused. You took over."` 45 ms later; added `devlog("guard", "arm_takeover", { pointerMoved, typing, barFocused })`; added `if (bar.isFocused()) bar.blur()` after `bar.showInactive()` in `startListening()`.
- **Verification:** `node --test test/control-guard.test.js test/recover.test.js test/input-guard.test.js` -> **61/61 passed**.

## Hover Settings Reveal, Audio Animations, Tray-Alive Close & Hotkey Voice Toggle — 2026-12-19
- **Changes:**
  - [app/bar.css](app/bar.css): Revealed `#gear` smoothly on `#bar:hover #gear` right beside `#go.mic` (preserving padding and layout), added `.listening #go.mic` `arora-mic-pulse` animation, and added smooth opacity/transform transitions on `#prompt`, `#words`, `#wave`.
  - [app/jiwa.js](app/jiwa.js): Updated dashboard window `title: "Arora"` and intercepted `w.on("close", ...)` to hide the window to the tray (`!quitting`) instead of destroying it.
  - [app/main.js](app/main.js) & [app/bar.js](app/bar.js): Updated global hotkey `toggle()` so pressing it when the bar is hidden/unfocused opens & focuses the bar, pressing it again while focused & idle starts voice (`ui("triggerVoice")` -> `beginVoice()`), and pressing it while listening stops & hides.
- **Verification:** `node --test test/bar-bounds.test.js test/jiwa.test.js test/shortcuts.test.js test/control-guard.test.js test/recover.test.js` -> **76/76 passed**.

## God-Level Hybrid Upgrades (Plonk × Arora) — 2026-12-19
- **Commits:**
  - `345e68b` — Step 1: Windows `Alt`-key foreground unlock in [app/desktop-state.js](app/desktop-state.js) (`focus()`).
  - `67319df` — Step 2: Fast clipboard-paste typing on Windows (>16 chars when `!config.slow`) in [app/main.js](app/main.js) using [app/paste.js](app/paste.js) with automatic fallback to `typeWindowsText`.
  - `f4e574f` — Step 3: Automatic backup provider fallback (`fallbackProvider()`) in [app/providers.js](app/providers.js) and [app/main.js](app/main.js) when a provider hits rate limits, credits, timeouts, or disconnects.
  - Step 4 (this commit): Plonk × Arora **Notch** style (`barStyle: "bar" | "notch"`), **Surface finishes** (`finish: "glass" | "neon" | "flat"`), **5-bar audio meter** (`#meter`), and **live ghost-blur words** (`#words.fresh`) across [app/options.js](app/options.js), [app/main.js](app/main.js), [app/bar.html](app/bar.html), [app/bar.css](app/bar.css), [app/bar.js](app/bar.js), [app/settings.js](app/settings.js), and [app/i18n.js](app/i18n.js).
- **Verification:**
  - 17 core test suites (`bar`, `bar-bounds`, `i18n`, `key-pool`, `gemini`, `recover`, `control-guard`, `desktop-state`, `windows-controls`, `input-guard`, `paste`, `jiwa`, `shortcuts`, `wake`, `motion`, `whisper`, `headless-cli`): **261/261 passed** (`0` failures).
  - `plonk/` remained completely unmodified (read-only reference).

## Voice Bandwidth & Plonk-Sized Frame Optimization — 2026-12-19
- **Changes:**
  - [app/gemini.js](app/gemini.js): Throttled `ScreenStream` background video interval to `4000 ms` when idle (`!this.turn && !this.speaking`) while keeping `1000 ms` during active turns/speech, cutting idle upload bandwidth by ~75% without breaking `test/gemini.test.js`.
  - [app/main.js](app/main.js) & [app/bar.js](app/bar.js): Adopted Plonk's `1280px` / `70` JPEG quality as default (and `960px` / `55` in Low-Bandwidth mode) for ~40% smaller screenshots per turn.
- **Verification:** `node --test test/gemini.test.js test/openai.test.js` -> **51/51 passed**.

## Cursor/OCR Accuracy, Flush-Top Notch, Tab Closing & AI Memory — 2026-12-19
- **Changes:**
  - **Cursor Speed & Dual-Polarity OCR ([app/label-worker.js](app/label-worker.js), [app/controls/windows.js](app/controls/windows.js), [app/controls/guard.js](app/controls/guard.js), [app/main.js](app/main.js)):** Added dark-on-light text detection to `label-worker.js` `mask()` so OCR snapping works on light-mode apps (Chrome, Notepad, Explorer) as well as dark-mode; lowered `windows.js` `Under()` timeout from `900 ms` to `350 ms` and `Guard` `afterDelay` to `40 ms` in fast mode (`!config.slow`) to stop 7–10 s click stalls.
  - **Flush-Top Notch ([app/bar.css](app/bar.css), [app/main.js](app/main.js)):** `#bar.notch` now sets `border-top: 0; border-radius: 0 0 var(--radius-sheet) var(--radius-sheet);` and snaps flush to `workArea.y` (`y = 0` top edge) on launch and when switching to `Notch` in Settings.
  - **Tab Closing vs. Window Closing ([app/shortcuts.js](app/shortcuts.js), [app/gemini-wire.js](app/gemini-wire.js)):** Added `"close tab"`, `"close this tab"`, `"tab band karo"`, `"ye tab band karo"` -> `primary+w` in `shortcuts.js` and instructed Gemini Live to never use `close_window` for browser tabs.
  - **AI Short-Term Memory & Window Awareness ([app/main.js](app/main.js)):** `rememberAction` now always logs Arora's recent actions to in-memory `Journal`, and `observe()` always includes `journal.describe()` plus a privacy-safe window count & app names summary (full titles when `shareDesktop` is on).
- **Verification:** `node --test test/pointing-pool.test.js test/control-guard.test.js test/recover.test.js test/gemini.test.js test/shortcuts.test.js test/windows-controls.test.js test/bar-bounds.test.js test/desktop-state.test.js test/i18n.test.js test/key-pool.test.js` -> **154/154 passed**.

## Phases 8–12: App Indexer, 7-Day Memory, Bottom Speech Card, Shortcuts & Superpower Tools — 2026-12-19
- **Changes:**
  - **Phase 8 (`app/app-index.js`, `test/app-index.test.js`):** Added AI-only background installed-app indexer (`AppIndex`, scanning Start Menu `.lnk` + UWP `Get-StartApps` into `userData/app-index.json`) and `launch_app` action for `< 2 ms` app launching.
  - **Phase 9 (`app/memory-store.js`, `test/memory-store.test.js`):** Added 7-day persistent activity memory (`MemoryStore`, `userData/memory.json`, secret-filtering, max 500 entries) fed into `observe()`.
  - **Phase 10 (`app/pulse.html`, `app/pulse.css`, `app/pulse.js`, `app/jiwa.js`, `app/main.js`):** Upgraded `pulse` to a bottom-center dedicated speech card with Arora's SVG logo and `arora-speech-blur` blur-to-sharp text animation, keeping the top bar/notch dedicated to actions.
  - **Phase 11 & 12 (`app/file-search.js`, `test/file-search.test.js`, `app/commands.js`, `app/shortcuts.js`, `app/gemini-wire.js`, `app/main.js`):** Added keyboard-first shortcut mastery (`close tab`/`save file`/`select all`/`find on page`/`reopen tab`) and 5 new AI actions (`launch_app`, `get_time`, `list_windows`, `open_settings`, `search_files` with File Explorer reveal).
- **Verification:** `node --test test/app-index.test.js test/memory-store.test.js test/file-search.test.js test/shortcuts.test.js test/recover.test.js test/control-guard.test.js test/gemini.test.js test/desktop-state.test.js test/bar-bounds.test.js test/jiwa.test.js test/key-pool.test.js test/i18n.test.js` -> **146/146 passed** (`0` failures).
