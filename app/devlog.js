// Structured terminal logger for developer diagnostics.
// Enabled by default during `npm start` (JIWA_DEV_LOG=1), silent in unit tests unless opted in.
const SENSITIVE = /key|secret|token|authorization|password/i;

function enabled() {
  return process.env.JIWA_DEV_LOG === "1";
}

function sanitize(value) {
  if (value == null) return value;
  if (typeof value === "string")
    return value.length > 240 ? value.slice(0, 240) + "…" : value;
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) return value.slice(0, 10).map(sanitize);
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = SENSITIVE.test(k) ? "[redacted]" : sanitize(v);
  }
  return out;
}

function stamp() {
  return new Date().toISOString().slice(11, 23);
}

function format(detail) {
  if (detail === undefined) return "";
  try {
    return " " + JSON.stringify(sanitize(detail));
  } catch {
    return "";
  }
}

function devlog(scope, event, detail) {
  if (!enabled()) return;
  console.log(`[${stamp()}] [${scope}] ${event}${format(detail)}`);
}

function deverr(scope, event, error, detail) {
  if (!enabled()) return;
  const msg = error?.message || String(error || "Unknown error");
  const extra = {
    ...(error?.code ? { code: error.code } : {}),
    ...(error?.statusCode ? { statusCode: error.statusCode } : {}),
    ...(detail && typeof detail === "object" ? detail : {}),
  };
  console.error(
    `[${stamp()}] [${scope}] ERROR ${event}: ${msg}${Object.keys(extra).length ? format(extra) : ""}`,
  );
}

module.exports = { devlog, deverr, enabled };
