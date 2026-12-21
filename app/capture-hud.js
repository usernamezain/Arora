// Top-right Capture Pill HUD: shows brief "Sent HH:MM:SS" badge when a
// snapshot is sent to the AI, then collapses to a clickable/draggable pill;
// clicking expands/collapses the full snapshot send-time history.
const { app, ipcMain, screen } = require("electron");

const PILL_HEIGHT = 42;
const COLLAPSED_WIDTH = 44;
const TOAST_WIDTH = 166;
const HISTORY_WIDTH = 224;
const AUTO_HIDE_MS = 4000;
const MAX_HISTORY = 50;

function createCaptureHud({
  windowFor,
  getFinish,
  getEdgeMargin,
  getPosition,
  setPosition,
  devlog,
}) {
  let win = null;
  let expanded = false;
  let hideTimer = null;
  let lastAt = null;
  const history = [];

  const boundsFor = (width, height) => {
    const { workArea } = screen.getPrimaryDisplay();
    const margin = Math.max(0, Number(getEdgeMargin?.() ?? 12));
    const saved = getPosition?.();
    let x = Math.round(workArea.x + workArea.width - width - margin);
    let y = Math.round(workArea.y + Math.max(8, margin));
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
      const display = screen.getDisplayNearestPoint(saved).workArea;
      x = Math.max(
        display.x + margin,
        Math.min(display.x + display.width - width - margin, saved.x),
      );
      y = Math.max(
        display.y + Math.min(margin, 8),
        Math.min(display.y + display.height - height - margin, saved.y),
      );
    }
    return { width, height, x, y };
  };

  const renderState = (mode) => {
    if (!win || win.isDestroyed()) return;
    let width = COLLAPSED_WIDTH;
    let height = PILL_HEIGHT;
    if (mode === "history") {
      width = HISTORY_WIDTH;
      height = Math.min(260, 48 + Math.max(1, history.length) * 26);
    } else if (mode === "toast") {
      width = TOAST_WIDTH;
      height = PILL_HEIGHT;
    }
    const b = boundsFor(width, height);
    win.setBounds(b);
    win.webContents.send("ui", "captureHud", {
      mode,
      at: lastAt,
      history,
      finish: getFinish?.() || "glass",
    });
    if (!win.isVisible()) win.showInactive();
  };

  const scheduleCollapse = () => {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (!expanded && win && !win.isDestroyed()) renderState("collapsed");
    }, AUTO_HIDE_MS);
  };

  const ensureWindow = (initialMode) => {
    const b = boundsFor(
      initialMode === "toast" ? TOAST_WIDTH : COLLAPSED_WIDTH,
      PILL_HEIGHT,
    );
    win = windowFor("capture-pill", {
      ...b,
      focusable: false,
    });
    win.setIgnoreMouseEvents(false);
    win.once("ready-to-show", () => {
      renderState(expanded ? "history" : initialMode);
    });
  };

  const onToggle = (event) => {
    if (!win || win.isDestroyed() || event.sender !== win.webContents) return;
    clearTimeout(hideTimer);
    expanded = !expanded;
    renderState(expanded ? "history" : "collapsed");
  };
  const onMove = (event, dx, dy) => {
    if (!win || win.isDestroyed() || event.sender !== win.webContents) return;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    const b = win.getBounds();
    const display = screen.getDisplayMatching(b).workArea;
    const margin = Math.max(0, Number(getEdgeMargin?.() ?? 12));
    const x = Math.max(
      display.x + margin,
      Math.min(display.x + display.width - b.width - margin, b.x + Math.round(dx)),
    );
    const y = Math.max(
      display.y,
      Math.min(display.y + display.height - b.height - margin, b.y + Math.round(dy)),
    );
    win.setPosition(x, y);
    setPosition?.({ x, y });
  };
  ipcMain?.on?.("captureToggle", onToggle);
  ipcMain?.on?.("captureMove", onMove);

  return {
    reposition() {
      if (!win || win.isDestroyed()) return;
      renderState(expanded ? "history" : "collapsed");
    },
    record(at = Date.now()) {
      if (!app.isReady()) return;
      lastAt = at;
      history.unshift(at);
      if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
      devlog?.("capture", "sent", { at, count: history.length });
      if (!win || win.isDestroyed()) {
        ensureWindow(expanded ? "history" : "toast");
      } else {
        renderState(expanded ? "history" : "toast");
      }
      if (!expanded) scheduleCollapse();
    },
    close() {
      clearTimeout(hideTimer);
      ipcMain?.off?.("captureToggle", onToggle);
      ipcMain?.off?.("captureMove", onMove);
      if (win && !win.isDestroyed()) win.close();
      win = null;
    },
  };
}

module.exports = { createCaptureHud };
