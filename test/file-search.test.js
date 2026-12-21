const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { searchFiles } = require("../app/file-search");

test("searchFiles finds matching files quickly and skips node_modules", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "arora-search-"));
  try {
    fs.mkdirSync(path.join(dir, "Projects"));
    fs.mkdirSync(path.join(dir, "node_modules"));
    fs.writeFileSync(path.join(dir, "Projects", "budget-2026.xlsx"), "");
    fs.writeFileSync(path.join(dir, "node_modules", "budget-hidden.js"), "");
    const found = searchFiles("budget", [dir]);
    assert.equal(found.length, 1);
    assert.equal(found[0].name, "budget-2026.xlsx");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
