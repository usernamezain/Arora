const { readdirSync } = require("node:fs");
const { join } = require("node:path");
const { spawnSync } = require("node:child_process");

const skip = new Set([
  "benchmarks.test.js",
  "costs.test.js",
  "demo.test.js",
  "design.test.js",
  "desktop-demo.test.js",
  "i18n.test.js",
  "language-guides.test.js",
  "verify-sources.test.js",
]);

const testDir = join(__dirname, "../test");
const files = readdirSync(testDir)
  .filter((f) => f.endsWith(".test.js") && !skip.has(f))
  .sort()
  .map((f) => join(testDir, f));

const res = spawnSync(process.execPath, ["--test", ...files], {
  stdio: "inherit",
});
process.exit(res.status ?? 1);
