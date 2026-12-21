// Fast breadth-first file & folder search across user folders.
const fs = require("node:fs");
const path = require("node:path");

const SKIP = new Set([
  "node_modules",
  ".git",
  "$RECYCLE.BIN",
  "AppData",
  "dist",
  "build",
  ".next",
  "__pycache__",
  ".venv",
  "venv",
]);
const NOISE = new Set(["folder", "folders", "directory", "dir", "file", "files"]);
const SINGULAR_FOLDERS = {
  download: "downloads",
  document: "documents",
  picture: "pictures",
  video: "videos",
};

function searchFiles(
  query,
  roots,
  { maxResults = 15, maxDepth = 4, timeBudgetMs = 1500 } = {},
) {
  const rawTokens = String(query || "")
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!rawTokens.length) return [];
  const filtered = rawTokens.filter((t) => !NOISE.has(t));
  const tokens = (filtered.length ? filtered : rawTokens).map(
    (t) => SINGULAR_FOLDERS[t] || t,
  );
  const fullPhrase = tokens.join(" ");
  const matches = [];
  const seen = new Set();
  const deadline = performance.now() + timeBudgetMs;
  const queue = [];

  for (const root of roots) {
    if (!root) continue;
    const base = path.basename(root).toLowerCase();
    if (tokens.every((t) => base.includes(t))) {
      seen.add(root);
      matches.push({
        name: path.basename(root) || root,
        path: root,
        isDir: true,
        score: base === fullPhrase ? 100 : 80,
      });
    }
    queue.push({ dir: root, depth: 0 });
  }

  let head = 0;
  while (
    head < queue.length &&
    matches.length < maxResults * 2 &&
    performance.now() <= deadline
  ) {
    const { dir, depth } = queue[head++];
    if (depth > maxDepth) continue;
    let items;
    try {
      items = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of items) {
      if (performance.now() > deadline) break;
      if (entry.name.startsWith(".") || SKIP.has(entry.name)) continue;
      const lower = entry.name.toLowerCase();
      const full = path.join(dir, entry.name);
      const isDir = entry.isDirectory();
      if (tokens.every((t) => lower.includes(t)) && !seen.has(full)) {
        seen.add(full);
        let score = isDir ? 20 : 10;
        if (lower === fullPhrase) score += 60;
        else if (lower.startsWith(fullPhrase)) score += 30;
        score -= depth * 2;
        matches.push({ name: entry.name, path: full, isDir, score });
      }
      if (isDir && depth < maxDepth) {
        queue.push({ dir: full, depth: depth + 1 });
      }
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, maxResults).map(({ name, path: p, isDir }) => ({
    name,
    path: p,
    isDir,
  }));
}

module.exports = { searchFiles };
