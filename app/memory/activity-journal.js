// Rolling 7-day persistent workspace & activity journal for Arora.
const fs = require("node:fs");
const path = require("node:path");

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 300;

class ActivityJournal {
  constructor(filePath, now = () => Date.now()) {
    this.filePath = filePath;
    this.now = now;
    this.entries = [];
    this.loaded = false;
  }

  load() {
    if (this.loaded) return this.entries;
    this.loaded = true;
    if (!this.filePath) return this.entries;
    try {
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cutoff = this.now() - SEVEN_DAYS_MS;
        this.entries = parsed
          .filter((e) => e && typeof e.at === "number" && e.at >= cutoff)
          .slice(-MAX_ENTRIES);
      }
    } catch {
      this.entries = [];
    }
    return this.entries;
  }

  save() {
    if (!this.filePath) return;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.entries, null, 2), "utf8");
    } catch {}
  }

  record({ kind = "action", summary = "", targetPath = "", app = "" } = {}) {
    this.load();
    const cleanSummary = String(summary || "").trim();
    if (!cleanSummary) return null;
    const now = this.now();
    const cutoff = now - SEVEN_DAYS_MS;
    const entry = {
      at: now,
      kind: String(kind),
      summary: cleanSummary.slice(0, 240),
      ...(targetPath ? { targetPath: String(targetPath).slice(0, 500) } : {}),
      ...(app ? { app: String(app).slice(0, 80) } : {}),
    };
    this.entries = this.entries.filter((e) => e.at >= cutoff);
    this.entries.push(entry);
    if (this.entries.length > MAX_ENTRIES) {
      this.entries = this.entries.slice(-MAX_ENTRIES);
    }
    this.save();
    return entry;
  }

  recent(limit = 8) {
    this.load();
    const cutoff = this.now() - SEVEN_DAYS_MS;
    return this.entries
      .filter((e) => e.at >= cutoff)
      .slice(-limit)
      .reverse();
  }

  find(query, limit = 5) {
    const tokens = String(query || "")
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (!tokens.length) return this.recent(limit);
    return this.recent(MAX_ENTRIES)
      .filter((e) => {
        const hay = `${e.kind} ${e.summary} ${e.targetPath || ""} ${e.app || ""}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, limit);
  }

  formatForPrompt(limit = 4) {
    const items = this.recent(limit);
    if (!items.length) return "";
    return items
      .map((e) => (e.targetPath ? `${e.summary} (${e.targetPath})` : e.summary))
      .join(" | ");
  }
}

module.exports = { ActivityJournal, SEVEN_DAYS_MS, MAX_ENTRIES };
