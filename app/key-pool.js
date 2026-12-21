// Multi-key rotation and rate-limit tracking per provider.
// Supports comma-, semicolon-, or newline-separated keys in Settings or .env.

function parseKeys(raw) {
  if (typeof raw !== "string" || !raw.trim()) return [];
  const seen = new Set();
  const list = [];
  for (const part of raw.split(/[\r\n,;]+/)) {
    const key = part.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    list.push(key);
  }
  return list;
}

function maskKey(key) {
  if (!key) return "";
  if (key.length <= 10) return key.slice(0, 3) + "…";
  return key.slice(0, 6) + "…" + key.slice(-4);
}

function headerValue(headers, name) {
  if (!headers) return null;
  if (typeof headers.get === "function") return headers.get(name);
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) return String(v);
  }
  return null;
}

function parseRetryMs(headers) {
  const raw =
    headerValue(headers, "retry-after") ||
    headerValue(headers, "x-ratelimit-reset-requests");
  if (!raw) return 60000;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) return Math.min(300000, num * 1000);
  const match = /^(\d+(?:\.\d+)?)(ms|s|m)$/i.exec(raw.trim());
  if (match) {
    const val = Number(match[1]);
    const unit = match[2].toLowerCase();
    if (unit === "ms") return Math.max(1000, val);
    if (unit === "s") return Math.max(1000, val * 1000);
    if (unit === "m") return Math.min(300000, val * 60000);
  }
  return 60000;
}

class KeyPool {
  constructor(now = () => Date.now()) {
    this.now = now;
    this.states = new Map();
  }
  entry(provider, key) {
    const id = `${provider}:${key}`;
    let st = this.states.get(id);
    if (!st) {
      st = {
        status: "ready",
        remainingRequests: null,
        remainingTokens: null,
        limitRequests: null,
        resetAt: 0,
      };
      this.states.set(id, st);
    }
    if (st.status === "limited" && st.resetAt && this.now() >= st.resetAt) {
      st.status = "ready";
      st.resetAt = 0;
    }
    return st;
  }
  current(provider, raw) {
    const keys = parseKeys(raw);
    if (!keys.length) return "";
    if (keys.length === 1) return keys[0];
    const ready = keys.find((k) => this.entry(provider, k).status === "ready");
    if (ready) return ready;
    // All keys are limited or invalid: pick the limited one with earliest resetAt.
    let best = keys[0];
    let bestReset = Infinity;
    for (const k of keys) {
      const st = this.entry(provider, k);
      if (st.status === "limited" && st.resetAt < bestReset) {
        best = k;
        bestReset = st.resetAt;
      }
    }
    return best;
  }
  recordHeaders(provider, key, headers) {
    if (!provider || !key || !headers) return;
    const st = this.entry(provider, key);
    const remReq = headerValue(headers, "x-ratelimit-remaining-requests");
    const remTok = headerValue(headers, "x-ratelimit-remaining-tokens");
    const limReq = headerValue(headers, "x-ratelimit-limit-requests");
    if (remReq != null && remReq !== "") st.remainingRequests = Number(remReq);
    if (remTok != null && remTok !== "") st.remainingTokens = Number(remTok);
    if (limReq != null && limReq !== "") st.limitRequests = Number(limReq);
  }
  rotate(provider, raw, key, status, headers) {
    const keys = parseKeys(raw);
    if (!key || !keys.length) return null;
    const st = this.entry(provider, key);
    if (status === 401 || status === 403) {
      st.status = "invalid";
    } else if (status === 429 || status === 402) {
      st.status = "limited";
      st.remainingRequests = 0;
      st.resetAt = this.now() + parseRetryMs(headers);
    }
    return keys.find((k) => k !== key && this.entry(provider, k).status === "ready") || null;
  }
  summary(provider, raw) {
    const keys = parseKeys(raw);
    const activeKey = this.current(provider, raw);
    const items = keys.map((k, index) => {
      const st = this.entry(provider, k);
      const cooldownSec =
        st.status === "limited" && st.resetAt > this.now()
          ? Math.ceil((st.resetAt - this.now()) / 1000)
          : 0;
      return {
        index: index + 1,
        masked: maskKey(k),
        active: k === activeKey,
        status: st.status,
        remainingRequests: Number.isFinite(st.remainingRequests)
          ? st.remainingRequests
          : null,
        limitRequests: Number.isFinite(st.limitRequests)
          ? st.limitRequests
          : null,
        remainingTokens: Number.isFinite(st.remainingTokens)
          ? st.remainingTokens
          : null,
        cooldownSec,
      };
    });
    return {
      total: keys.length,
      ready: items.filter((i) => i.status === "ready").length,
      activeIndex: items.find((i) => i.active)?.index || 0,
      keys: items,
    };
  }
}

const keyPool = new KeyPool();
module.exports = { KeyPool, keyPool, parseKeys, maskKey };
