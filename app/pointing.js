const { Worker } = require("node:worker_threads");

const READ_TIMEOUT = 700;
const IDLE_TIMEOUT = 120000;
const MAX_PIXELS = 4_000_000;

// Accept only an unambiguous, complete label. Never turn a match into input.
// When a coordinate hint { x, y } is provided, supports sliding-window phrase
// matching on a shared line and picks the closest confident match near the hint.
function matchLabel(words, target, width, height, hint = null) {
  const clean = (text) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const full = clean(target).replace(/^(?:the )/, "");
  // "the copy link" may name a "Copy link" control or a "Copy" link.
  const names = [full, full.replace(/ (?:button|tab|link)$/, "")];
  if (names[1].length < 2 || /[^\x00-\x7f]/.test(target)) return null;
  const minConf = hint ? 0.58 : 0.78;
  const matches = [];
  let line = [];
  const pushSpan = (span) => {
    const rects = span.map((w) => w.rect);
    const x = Math.round(
      (500 * (rects[0].left + rects.at(-1).right)) / width,
    );
    const y = Math.round(
      (500 *
        (Math.min(...rects.map((r) => r.top)) +
          Math.max(...rects.map((r) => r.bottom)))) /
        height,
    );
    if (x >= 0 && x <= 1000 && y >= 0 && y <= 1000) {
      const avgConf =
        span.reduce((sum, w) => sum + (w.confidence || 0), 0) / span.length;
      matches.push({ x, y, avgConf });
    }
  };
  for (const word of words) {
    const text = clean(word.text);
    if (text) line.push({ ...word, text });
    if (!(word.flags & 2)) continue;
    if (
      line.length > 1 &&
      line[0].confidence < 0.65 &&
      /^(?:ii|ll|il|li|1)$/.test(line[0].text)
    )
      line.shift();
    if (!hint) {
      if (
        names.includes(line.map((w) => w.text).join(" ")) &&
        line.every((w) => w.confidence >= minConf)
      ) {
        pushSpan(line);
      }
    } else {
      for (let i = 0; i < line.length; i++) {
        let phrase = "";
        for (let j = i; j < line.length; j++) {
          if (line[j].confidence < minConf) break;
          phrase = phrase ? phrase + " " + line[j].text : line[j].text;
          if (names.includes(phrase)) pushSpan(line.slice(i, j + 1));
        }
      }
    }
    line = [];
  }
  if (!matches.length) return null;
  if (matches.length === 1) return { x: matches[0].x, y: matches[0].y };
  if (!hint || !Number.isFinite(hint.x) || !Number.isFinite(hint.y)) return null;
  let best = null;
  let bestDist = Infinity;
  for (const m of matches) {
    const d = Math.hypot(m.x - hint.x, m.y - hint.y);
    if (d < bestDist) {
      bestDist = d;
      best = m;
    }
  }
  return best && bestDist <= 220 ? { x: best.x, y: best.y } : null;
}

function decodeFrame(frame) {
  const { nativeImage } = require("electron");
  const img = nativeImage.createFromDataURL(frame);
  const { width, height } = img.getSize();
  if (!width || !height || width * height > MAX_PIXELS) return null;
  return { width, height, data: img.toBitmap() };
}

function decodeFrameNear(frame, hintX, hintY) {
  const { nativeImage } = require("electron");
  const img = nativeImage.createFromDataURL(frame);
  const { width, height } = img.getSize();
  if (!width || !height || width * height > MAX_PIXELS) return null;
  const roiW = Math.min(width, 440);
  const roiH = Math.min(height, 240);
  const cx = Math.round((hintX / 1000) * width);
  const cy = Math.round((hintY / 1000) * height);
  const left = Math.max(0, Math.min(width - roiW, cx - Math.floor(roiW / 2)));
  const top = Math.max(0, Math.min(height - roiH, cy - Math.floor(roiH / 2)));
  const cropped = img.crop({ x: left, y: top, width: roiW, height: roiH });
  return {
    width: roiW,
    height: roiH,
    fullWidth: width,
    fullHeight: height,
    offsetX: left,
    offsetY: top,
    data: cropped.toBitmap(),
  };
}

// Keep one OCR worker and its engine alive across requests. Requests carry an
// id so a timed-out or aborted response can never resolve a later request.
// Only one read runs in the worker at a time: concurrent reads wait in this
// pool's queue instead of piling bitmaps onto the worker's own queue. A queued
// read that is cancelled or times out is dropped before it ever reaches the
// worker, and losing the active read terminates the worker so the next live
// read starts a fresh one instead of waiting behind a job nobody will collect.
class LabelPool {
  constructor(options = {}) {
    this.timeout = options.timeout ?? READ_TIMEOUT;
    this.idleMs = options.idleMs ?? IDLE_TIMEOUT;
    this.decode = options.decode ?? decodeFrame;
    this.createWorker =
      options.createWorker ??
      (() =>
        new Worker(require.resolve("./label-worker"), {
          stdout: true,
          stderr: true,
          env: {},
        }));
    this.worker = null;
    this.active = null;
    this.queue = [];
    this.pending = new Map();
    this.nextId = 0;
    this.idleTimer = null;
  }

  ensureWorker() {
    clearTimeout(this.idleTimer);
    this.idleTimer = null;
    if (this.worker) return this.worker;
    const worker = (this.worker = this.createWorker());
    worker.on("message", (message) => this.receive(worker, message));
    worker.on("error", () => this.fail(worker));
    worker.on("exit", () => this.fail(worker));
    worker.unref?.();
    return worker;
  }

  receive(worker, message) {
    if (worker !== this.worker) return;
    const request = this.pending.get(message?.id);
    if (!request || request !== this.active) return;
    this.finish(request.id, {
      words: message.words,
      width: request.width,
      height: request.height,
    });
  }

  finish(id, value) {
    const request = this.pending.get(id);
    if (!request) return;
    this.pending.delete(id);
    clearTimeout(request.timer);
    request.signal?.removeEventListener("abort", request.abort);
    if (this.active === request) this.active = null;
    request.resolve(value);
    this.afterSettle();
  }

  // Abort or timeout. A queued request is simply dropped from the queue; an
  // active one takes its busy worker with it so nothing stays queued behind a
  // job nobody will ever collect.
  cancel(id) {
    const request = this.pending.get(id);
    if (!request) return;
    if (request === this.active) this.dropWorker(true);
    else {
      const index = this.queue.indexOf(request);
      if (index !== -1) this.queue.splice(index, 1);
    }
    this.finish(id, null);
  }

  // Terminate the current worker and drop every reference to it, leaving no
  // live worker behind. The next live read builds a fresh one.
  dropWorker(terminate) {
    clearTimeout(this.idleTimer);
    this.idleTimer = null;
    const worker = this.worker;
    this.worker = null;
    this.active = null;
    if (worker && terminate) worker.terminate();
  }

  // Hand at most one queued request to the worker.
  pump() {
    while (!this.active && this.queue.length) {
      const request = this.queue.shift();
      if (this.pending.get(request.id) !== request) continue;
      let worker;
      try {
        worker = this.ensureWorker();
      } catch {
        this.finish(request.id, null);
        continue;
      }
      this.active = request;
      worker.ref?.();
      try {
        worker.postMessage({
          id: request.id,
          width: request.width,
          height: request.height,
          data: request.data,
        });
      } catch {
        this.dropWorker(true);
        this.finish(request.id, null);
      }
    }
  }

  afterSettle() {
    this.pump();
    if (this.pending.size) return;
    this.worker?.unref?.();
    if (!this.worker) return;
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (!this.worker || this.pending.size) return;
      const worker = this.worker;
      this.worker = null;
      this.active = null;
      this.idleTimer = null;
      worker.terminate();
    }, this.idleMs);
    this.idleTimer.unref?.();
  }

  fail(worker) {
    if (worker !== this.worker) return;
    this.dropWorker(true);
    this.queue = [];
    for (const id of [...this.pending.keys()]) this.finish(id, null);
  }

  read(frame, signal) {
    if (!frame || signal?.aborted) return Promise.resolve(null);
    let image;
    try {
      image = this.decode(frame);
    } catch {
      return Promise.resolve(null);
    }
    if (!image) return Promise.resolve(null);
    const { width, height, data } = image;
    if (!width || !height || width * height > MAX_PIXELS)
      return Promise.resolve(null);
    return new Promise((resolve) => {
      const id = ++this.nextId;
      const request = { id, resolve, width, height, data, signal };
      request.abort = () => this.cancel(id);
      request.timer = setTimeout(() => this.cancel(id), this.timeout);
      this.pending.set(id, request);
      this.queue.push(request);
      signal?.addEventListener("abort", request.abort, { once: true });
      this.pump();
    });
  }

  close() {
    clearTimeout(this.idleTimer);
    this.idleTimer = null;
    this.queue = [];
    const worker = this.worker;
    this.worker = null;
    this.active = null;
    for (const id of [...this.pending.keys()]) this.finish(id, null);
    worker?.terminate();
  }
}

let pool;
const ocrCache = new Map();
const OCR_CACHE_MAX = 4;

// Resolve the OCR words of one frame, or null (with a small LRU frame cache).
function readWords(frame, signal) {
  if (!frame || signal?.aborted) return Promise.resolve(null);
  if (ocrCache.has(frame)) {
    const cached = ocrCache.get(frame);
    ocrCache.delete(frame);
    ocrCache.set(frame, cached);
    return Promise.resolve(cached);
  }
  if (!pool) pool = new LabelPool();
  return pool.read(frame, signal).then((res) => {
    if (res) {
      if (ocrCache.size >= OCR_CACHE_MAX) {
        ocrCache.delete(ocrCache.keys().next().value);
      }
      ocrCache.set(frame, res);
    }
    return res;
  });
}

// Fast ROI OCR around a normalized (0-1000) hint coordinate.
function readWordsNear(frame, hintX, hintY, signal) {
  if (!frame || signal?.aborted) return Promise.resolve(null);
  let roi;
  try {
    roi = decodeFrameNear(frame, hintX, hintY);
  } catch {
    return Promise.resolve(null);
  }
  if (!roi) return Promise.resolve(null);
  const roiPool = new LabelPool({
    decode: () => ({ width: roi.width, height: roi.height, data: roi.data }),
    timeout: 350,
  });
  return roiPool.read(frame, signal).then((res) => {
    roiPool.close();
    if (!res) return null;
    const words = (res.words || []).map((w) => ({
      ...w,
      rect: {
        left: w.rect.left + roi.offsetX,
        right: w.rect.right + roi.offsetX,
        top: w.rect.top + roi.offsetY,
        bottom: w.rect.bottom + roi.offsetY,
      },
    }));
    return { words, width: roi.fullWidth, height: roi.fullHeight };
  });
}

function closeLabelWorker() {
  pool?.close();
  pool = null;
  ocrCache.clear();
}

// Find one target on a frame. The demo recorder uses this directly.
function readLabel(frame, target, signal, read = readWords) {
  return read(frame, signal).then(
    (r) => r && matchLabel(r.words, target, r.width, r.height),
  );
}

module.exports = {
  matchLabel,
  readWords,
  readWordsNear,
  readLabel,
  LabelPool,
  closeLabelWorker,
};
