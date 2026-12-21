const test = require("node:test");
const assert = require("node:assert/strict");
const { MemoryStore, TTL_MS } = require("../app/memory-store");

test("MemoryStore retains 7 days, ignores secrets, and formats recent entries", () => {
  let now = 10_000_000_000;
  const mem = new MemoryStore(null, () => now);
  mem.add("app", "Opened Notepad");
  mem.add("app", "Opened Notepad"); // deduplicated
  mem.add("secret", "sk-proj-1234567890abcdef"); // ignored
  assert.equal(mem.recent().length, 1);
  assert.match(mem.describe(), /Opened Notepad/);

  now += TTL_MS + 1000;
  mem.add("app", "Opened Chrome");
  assert.equal(mem.recent().length, 1);
  assert.equal(mem.recent()[0].text, "Opened Chrome");
});
