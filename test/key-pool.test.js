const test = require("node:test");
const assert = require("node:assert/strict");
const { KeyPool, keyPool, parseKeys, maskKey } = require("../app/key-pool");
const { fallbackProvider } = require("../app/providers");

test("parseKeys splits comma, semicolon, and newline lists and deduplicates", () => {
  assert.deepEqual(parseKeys("k1, k2\nk3;k1\r\n "), ["k1", "k2", "k3"]);
  assert.deepEqual(parseKeys(""), []);
  assert.equal(maskKey("AQ.Ab8RN6JoMjZ-rup6Nam6u"), "AQ.Ab8…am6u");
});

test("KeyPool rotates on 429/401, tracks remaining limits, and cools down", () => {
  let now = 1000;
  const pool = new KeyPool(() => now);
  const raw = "key-one,key-two,key-three";

  assert.equal(pool.current("google", raw), "key-one");
  pool.recordHeaders("google", "key-one", {
    "x-ratelimit-remaining-requests": "12",
    "x-ratelimit-limit-requests": "60",
  });
  let sum = pool.summary("google", raw);
  assert.equal(sum.total, 3);
  assert.equal(sum.activeIndex, 1);
  assert.equal(sum.keys[0].remainingRequests, 12);
  assert.equal(sum.keys[0].limitRequests, 60);

  const next = pool.rotate("google", raw, "key-one", 429, { "retry-after": "15" });
  assert.equal(next, "key-two");
  assert.equal(pool.current("google", raw), "key-two");

  sum = pool.summary("google", raw);
  assert.equal(sum.ready, 2);
  assert.equal(sum.keys[0].status, "limited");
  assert.equal(sum.keys[0].cooldownSec, 15);

  now += 15000;
  sum = pool.summary("google", raw);
  assert.equal(sum.ready, 3);
  assert.equal(sum.keys[0].status, "ready");
});

test("fallbackProvider selects an alternate ready provider when primary is exhausted", () => {
  const env = { GEMINI_API_KEY: "AIza-1", OPENROUTER_API_KEY: "sk-or-1" };
  assert.equal(fallbackProvider("gemini", {}, env), "openrouter");
  keyPool.rotate("openrouter", "sk-or-1", "sk-or-1", 429, {});
  assert.equal(fallbackProvider("gemini", {}, env), null);
});
