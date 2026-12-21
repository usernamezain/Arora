// AI-only background index of installed Windows apps (.lnk, .exe, UWP StartApps).
// Cached in userData/app-index.json and queried in <2ms without opening a UI window.
const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");

const normalize = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/\.exe$|\.lnk$/i, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function scanStartMenu(dirs) {
  const results = [];
  const walk = (dir, depth = 0) => {
    if (depth > 4 || !dir) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (/\.lnk$/i.test(entry.name)) {
        const name = entry.name.replace(/\.lnk$/i, "").trim();
        if (!name || /uninstall|readme|help|manual|website/i.test(name)) continue;
        results.push({ name, norm: normalize(name), kind: "lnk", target: full });
      }
    }
  };
  for (const d of dirs) walk(d);
  return results;
}

class AppIndex {
  constructor(cachePath) {
    this.cachePath = cachePath;
    this.entries = [];
    this.loadCache();
  }
  loadCache() {
    if (!this.cachePath) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.cachePath, "utf8"));
      if (Array.isArray(parsed)) this.entries = parsed;
    } catch {}
  }
  saveCache() {
    if (!this.cachePath) return;
    try {
      fs.mkdirSync(path.dirname(this.cachePath), { recursive: true });
      fs.writeFileSync(this.cachePath, JSON.stringify(this.entries));
    } catch {}
  }
  async refresh() {
    if (process.platform !== "win32") return this.entries;
    const dirs = [
      process.env.ProgramData &&
        path.join(process.env.ProgramData, "Microsoft/Windows/Start Menu/Programs"),
      process.env.APPDATA &&
        path.join(process.env.APPDATA, "Microsoft/Windows/Start Menu/Programs"),
    ].filter(Boolean);
    const list = scanStartMenu(dirs);
    // Also index UWP / StartApps via PowerShell once in the background.
    const uwp = await new Promise((resolve) => {
      const ps = path.join(
        process.env.SystemRoot || "C:\\Windows",
        "System32/WindowsPowerShell/v1.0/powershell.exe",
      );
      execFile(
        ps,
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          "Get-StartApps | ConvertTo-Json -Compress",
        ],
        { windowsHide: true, timeout: 5000, maxBuffer: 2 * 1024 * 1024 },
        (err, stdout) => {
          if (err || !stdout) return resolve([]);
          try {
            const parsed = JSON.parse(stdout);
            const arr = Array.isArray(parsed) ? parsed : [parsed];
            resolve(
              arr
                .filter((a) => a?.Name && a?.AppID)
                .map((a) => ({
                  name: String(a.Name).trim(),
                  norm: normalize(a.Name),
                  kind: "uwp",
                  target: String(a.AppID).trim(),
                })),
            );
          } catch {
            resolve([]);
          }
        },
      );
    });
    const seen = new Set();
    const merged = [];
    for (const item of [...list, ...uwp]) {
      if (!item.norm || seen.has(item.norm + ":" + item.kind)) continue;
      seen.add(item.norm + ":" + item.kind);
      merged.push(item);
    }
    if (merged.length) {
      this.entries = merged;
      this.saveCache();
    }
    return this.entries;
  }
  find(query) {
    const q = normalize(query);
    if (!q || !this.entries.length) return null;
    const exact = this.entries.find((e) => e.norm === q);
    if (exact) return exact;
    const prefix = this.entries.find((e) => e.norm.startsWith(q + " "));
    if (prefix) return prefix;
    return this.entries.find((e) => e.norm.includes(q)) || null;
  }
  summary(max = 25) {
    if (!this.entries.length) return "";
    return this.entries
      .slice(0, max)
      .map((e) => e.name)
      .join(", ");
  }
}

module.exports = { AppIndex, normalize, scanStartMenu };
