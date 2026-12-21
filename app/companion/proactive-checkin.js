// Proactive ambient check-in companion: playfully nudges the user if idle
// for ~45 seconds with context-aware lines based on active app & folder.
const path = require("node:path");

const DEFAULT_IDLE_MS = 45_000;
const DEFAULT_COOLDOWN_MS = 120_000;
const CHECK_INTERVAL_MS = 10_000;

function pickCheckInLine(snap = {}, index = 0) {
  const app = String(snap.app || "").trim();
  const folder = snap.folder ? path.basename(snap.folder) : "";
  const candidates = [];

  if (/code|cursor|windsurf/i.test(app)) {
    candidates.push(
      `Still deep in ${app}? Want Arora to run a command or check something, or are you ignoring me?`,
    );
  }
  if (/chrome|edge|firefox|brave/i.test(app)) {
    candidates.push(
      `Scrolling around in ${app}? Tell me what to find or open — or do you not need me right now?`,
    );
  }
  if (/explorer/i.test(app) || folder) {
    candidates.push(
      `Hanging out in "${folder || "File Explorer"}"? Need me to create, duplicate, or clean up files there?`,
    );
  }
  if (app && !candidates.length) {
    candidates.push(
      `I see you in ${app}. What are we working on — want to use Arora or am I off duty?`,
    );
  }
  candidates.push(
    "Hey — it's been quiet for a bit. What are you doing? Want to use me or are we taking a break?",
    "Still here on standby! Need Arora to open, search, or run something?",
    "45 seconds of silence... working hard or just staring at the screen?",
  );

  return candidates[Math.abs(index) % candidates.length];
}

class ProactiveCheckIn {
  constructor({
    enabled = () => true,
    isBusy = () => false,
    getSnapshot,
    onNudge,
    idleMs = DEFAULT_IDLE_MS,
    cooldownMs = DEFAULT_COOLDOWN_MS,
    now = () => Date.now(),
  } = {}) {
    this.enabled = enabled;
    this.isBusy = isBusy;
    this.getSnapshot = getSnapshot;
    this.onNudge = onNudge;
    this.idleMs = idleMs;
    this.cooldownMs = cooldownMs;
    this.now = now;
    this.lastActiveAt = now();
    this.lastNudgeAt = 0;
    this.count = 0;
    this.timer = null;
  }

  touch() {
    this.lastActiveAt = this.now();
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.tick().catch(() => {});
    }, CHECK_INTERVAL_MS);
    this.timer.unref?.();
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }

  async tick() {
    if (!this.enabled() || this.isBusy()) {
      this.lastActiveAt = this.now();
      return null;
    }
    const now = this.now();
    if (now - this.lastActiveAt < this.idleMs) return null;
    if (this.lastNudgeAt && now - this.lastNudgeAt < this.cooldownMs) return null;
    const snap = (await this.getSnapshot?.()) || {};
    const line = pickCheckInLine(snap, this.count++);
    this.lastNudgeAt = now;
    this.lastActiveAt = now;
    this.onNudge?.(line, snap);
    return line;
  }
}

module.exports = {
  ProactiveCheckIn,
  pickCheckInLine,
  DEFAULT_IDLE_MS,
  DEFAULT_COOLDOWN_MS,
};
