const pill = document.getElementById("pill");
const timeEl = document.getElementById("time");
const historyEl = document.getElementById("history-list");

const fmt = (ts) =>
  new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

let dragState = null;
pill.addEventListener("mousedown", (e) => {
  if (e.button !== 0) return;
  dragState = { lastX: e.screenX, lastY: e.screenY, moved: false };
});
window.addEventListener("mousemove", (e) => {
  if (!dragState) return;
  const dx = e.screenX - dragState.lastX;
  const dy = e.screenY - dragState.lastY;
  if (!dragState.moved && Math.hypot(dx, dy) < 4) return;
  dragState.moved = true;
  dragState.lastX = e.screenX;
  dragState.lastY = e.screenY;
  sky.send("captureMove", dx, dy);
});
window.addEventListener("mouseup", () => {
  if (!dragState) return;
  const wasDragged = dragState.moved;
  dragState = null;
  if (!wasDragged) sky.send("captureToggle");
});

sky.on("ui", (name, data) => {
  if (name !== "captureHud") return;
  const mode = data?.mode || "collapsed";
  pill.classList.toggle("finish-neon", data?.finish === "neon");
  pill.classList.toggle("finish-flat", data?.finish === "flat");
  pill.classList.toggle("collapsed", mode === "collapsed");

  const list = Array.isArray(data?.history) ? data.history : [];
  if (mode === "history") {
    timeEl.textContent = `${tr("Snapshots")} (${list.length})`;
    historyEl.replaceChildren(
      ...list.map((ts, idx) => {
        const row = document.createElement("div");
        row.className = "hist-item";
        const num = document.createElement("span");
        num.className = "hist-idx";
        num.textContent = `#${list.length - idx}`;
        const t = document.createElement("span");
        t.textContent = fmt(ts);
        row.append(num, t);
        return row;
      }),
    );
    historyEl.hidden = false;
  } else {
    historyEl.hidden = true;
    timeEl.textContent = data?.at ? `${tr("Sent")} ${fmt(data.at)}` : "";
    if (mode === "toast") {
      pill.classList.remove("pulse");
      void pill.offsetWidth;
      pill.classList.add("pulse");
    }
  }
});
