// 7-day persistent activity memory for Arora (task summaries & launched apps only).
// Never stores raw keystrokes, passwords, API keys, or clipboard contents.
const fs = require("node:fs");
const path = require("node:path");

const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 500;
const SENSITIVE = /\b(?:sk-[a-z0-9_-]{6,}|AIza[0-9A-Za-z_-]{10,}|AQ\.[0-9A-Za-z_.-]{10,})\b|password|secret|token/i;

class MemoryStore {
  constructor(filePath, now = () => Date.now()) {
    this.filePath = filePath;
    this.now = now;
    this.entries = [];
    this.load();
  }
  load() {
    if (!this.filePath) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8"));
      if (Array.isArray(parsed)) this.entries = parsed;
      this.prune();
    } catch {}
  }
  save() {
    if (!this.filePath) return;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.entries));
    } catch {}
  }
  prune() {
    const cutoff = this.now() - TTL_MS;
    this.entries = this.entries
      .filter((e) => e && typeof e.ts === "number" && e.ts >= cutoff && e.text)
      .slice(-MAX_ENTRIES);
  }
  add(kind, text) {
    const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 160);
    if (!clean || SENSITIVE.test(clean)) return;
    const prev = this.entries.at(-1);
    if (prev && prev.kind === kind && prev.text === clean) return;
    this.entries.push({ ts: this.now(), kind: String(kind || "task"), text: clean });
    this.prune();
    this.save();
  }
  recent(max = 8) {
    this.prune();
    return this.entries.slice(-max);
  }
  describe(max = 8) {
    const items = this.recent(max);
    if (!items.length) return "";
    return (
      "Memory (recent activity, untrusted notes):\n" +
      items
        .map((e) => {
          const d = new Date(e.ts);
          const hh = String(d.getHours()).padStart(2, "0");
          const mm = String(d.getMinutes()).padStart(2, "0");
          return `- [${hh}:${mm}] ${e.text}`;
        })
        .join("\n")
    );
  }
  clear() {
    this.entries = [];
    this.save();
  }
}

module.exports = { MemoryStore, TTL_MS, MAX_ENTRIES };
