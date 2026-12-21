// Live desktop context snapshot (foreground app, active Explorer folder,
// and recent activity memory) with a short TTL cache so lookups stay fast.
class LiveContext {
  constructor({ getFrontApp, getExplorerPath, journal, cacheTtlMs = 1500 } = {}) {
    this.getFrontApp = getFrontApp;
    this.getExplorerPath = getExplorerPath;
    this.journal = journal;
    this.cacheTtlMs = cacheTtlMs;
    this.cachedFolder = undefined;
    this.cachedAt = 0;
  }

  async activeFolder() {
    const now = Date.now();
    if (this.cachedFolder !== undefined && now - this.cachedAt < this.cacheTtlMs) {
      return this.cachedFolder;
    }
    try {
      this.cachedFolder = await this.getExplorerPath?.();
      this.cachedAt = now;
    } catch {
      this.cachedFolder = undefined;
    }
    return this.cachedFolder;
  }

  invalidateFolder() {
    this.cachedAt = 0;
  }

  async snapshot() {
    const [appName, folder] = await Promise.all([
      Promise.resolve(this.getFrontApp?.()).catch(() => ""),
      this.activeFolder(),
    ]);
    const recent = this.journal?.formatForPrompt(4) || "";
    return {
      app: appName || "",
      folder: folder || "",
      recent,
    };
  }

  async formatPrefix() {
    const snap = await this.snapshot();
    const parts = [];
    if (snap.app) parts.push(`Active app: ${snap.app}`);
    if (snap.folder) parts.push(`Explorer folder: ${snap.folder}`);
    if (snap.recent) parts.push(`Recent: ${snap.recent}`);
    return parts.length ? `[Context: ${parts.join(" · ")}]` : "";
  }
}

module.exports = { LiveContext };
