const { setTimeout: wait } = require("node:timers/promises");
const apps = {
  chrome: ["chrome.exe", "Google Chrome"],
  edge: ["msedge.exe", "Microsoft Edge"],
  notepad: ["notepad.exe", "TextEdit"],
  calculator: ["calculatorapp.exe", "Calculator"],
  files: ["explorer.exe", "Finder"],
  vscode: ["code.exe", "Visual Studio Code"],
  word: ["winword.exe", "Microsoft Word"],
  excel: ["excel.exe", "Microsoft Excel"],
  slack: ["slack.exe", "Slack"],
  spotify: ["spotify.exe", "Spotify"],
};
const operations = [
  "close_window",
  "minimize_window",
  "maximize_window",
  "restore_window",
  "snap_left",
  "snap_right",
];
function windowCommand(input) {
  const s = input
    .toLowerCase()
    .replace(/[.!?।]+$/u, "")
    .replace(/^(?:ab |phir )/, "")
    .replace(/^(?:google chrome|(?:गूगल )?क्रोम)(?= |$)/, "chrome")
    .replace(
      /^(close|minimi[sz]e|maximi[sz]e|restore) (?:the )?google chrome(?= |$)/,
      "$1 chrome",
    )
    .replace(/^कैलकुलेटर/, "calculator")
    .replace(/^(?:vs code|visual studio code)/, "vscode");
  const en =
    /^(close|minimi[sz]e|maximi[sz]e|restore) (?:the )?([a-z]+)(?: window)?$/.exec(
      s,
    );
  const side =
    /^(?:snap |move |put )?([a-z]+) (?:ko |ki window ko )?(?:(?:minimi[sz]e |छोटा )(?:karke |kar ke |करके ))?(?:to |on )?(?:the )?(left|right)(?: side| half)?(?: mein| me| par| pe)?(?: laga do| laga de| kar do| rakho)?(?: screen ke)?$/.exec(
      s,
    );
  const hi =
    /^([a-z]+) (?:ko |को )?(band|close|minimi[sz]e|maximi[sz]e|restore|बंद)(?: kar do| kar de| karo| कर दो| कर दे| करो)?$/.exec(
      s,
    );
  const app = en?.[2] || side?.[1] || hi?.[1];
  if (!Object.hasOwn(apps, app)) return;
  const action = side
    ? "snap_" + side[2]
    : (en?.[1] || hi[2]).replace(/^(band|बंद)$/, "close").replace("ise", "ize") +
      "_window";
  return { action, text: app };
}
function placement(op, box) {
  const half = Math.floor(box.width / 2);
  if (op === "snap_left") return { ...box, width: half };
  if (op === "snap_right")
    return { ...box, x: box.x + half, width: box.width - half };
  return { ...box };
}
// The list is in z-order, top first. With several windows of the app, use the
// active one, otherwise the one used most recently, instead of asking.
function choose(list, active) {
  if (!list.length) throw Error("No matching window is open.");
  if (list.includes(active)) return active;
  return list[0];
}
function windowsBackend() {
  const user = require("koffi").load("user32.dll");
  const active = user.func("void *GetForegroundWindow()");
  const top = user.func("void *GetTopWindow(void *)");
  const next = user.func("void *GetWindow(void *, uint32_t)");
  const visible = user.func("int IsWindowVisible(void *)");
  const name = user.func("int GetClassNameW(void *, void *, int)");
  const show = user.func("int ShowWindowAsync(void *, int)");
  const post = user.func(
    "int PostMessageW(void *, uint32_t, uintptr_t, intptr_t)",
  );
  const iconic = user.func("int IsIconic(void *)");
  const zoomed = user.func("int IsZoomed(void *)");
  const rect = user.func("int GetWindowRect(void *, void *)");
  const place = user.func(
    "int SetWindowPos(void *, void *, int, int, int, int, uint32_t)",
  );
  const identify = require("./controls/front").windows();
  function matches(hwnd, app) {
    if (!hwnd || !visible(hwnd) || next(hwnd, 4)) return false;
    const buf = Buffer.alloc(512);
    const cls = buf.toString("utf16le", 0, 2 * name(hwnd, buf, 256));
    if (app === "files" && cls !== "CabinetWClass") return false;
    if (["chrome", "edge"].includes(app) && cls !== "Chrome_WidgetWin_1")
      return false;
    return identify(hwnd)?.id.toLowerCase() === apps[app][0];
  }
  function select(app) {
    const found = [],
      seen = new Set();
    for (
      let h = top(null);
      h && !seen.has(h) && seen.size < 4096;
      h = next(h, 2)
    ) {
      seen.add(h);
      if (matches(h, app)) found.push(h);
    }
    return choose(found, active());
  }
  return (app, op, area) => {
    const h = select(app);
    return async (check) => {
      await check();
      if (!matches(h, app) || select(app) !== h)
        throw Error("Window changed. Try again.");
      if (op === "close_window") {
        // SC_CLOSE respects the application's own unsaved-work prompt.
        if (!post(h, 0x112, 0xf060, 0))
          throw Error("Windows blocked the close request.");
        await wait(350);
        return matches(h, app)
          ? "Close requested. Check for a save prompt."
          : "Window closed";
      }
      const cmd = { minimize_window: 6, maximize_window: 3, restore_window: 9 }[
        op
      ];
      if (cmd) {
        if (!show(h, cmd)) throw Error("Windows blocked the window change.");
        await wait(280);
        if (
          !matches(h, app) ||
          !(cmd === 6
            ? iconic(h)
            : cmd === 3
              ? zoomed(h)
              : !iconic(h) && !zoomed(h))
        )
          throw Error("The app did not accept the requested window state.");
        return (
          "Window " + { 6: "minimized", 3: "maximized", 9: "restored" }[cmd]
        );
      }
      if (iconic(h) || zoomed(h)) {
        show(h, 9);
        await wait(260);
      }
      const box = placement(op, area);
      const buf = Buffer.alloc(16);
      if (!rect(h, buf)) throw Error("Cannot read window bounds.");
      const x = buf.readInt32LE(0),
        y = buf.readInt32LE(4);
      const start = {
        x,
        y,
        width: buf.readInt32LE(8) - x,
        height: buf.readInt32LE(12) - y,
      };
      const then = performance.now();
      for (;;) {
        await check();
        if (!matches(h, app)) throw Error("Window changed while moving.");
        const t = Math.min(1, (performance.now() - then) / 240);
        const v = t * t * (3 - 2 * t);
        const n = (k) => Math.round(start[k] + (box[k] - start[k]) * v);
        if (!place(h, null, n("x"), n("y"), n("width"), n("height"), 0x0014))
          throw Error("Windows blocked resizing.");
        if (t === 1) break;
        await wait(16);
      }
      if (
        !rect(h, buf) ||
        Math.abs(buf.readInt32LE(0) - box.x) > 16 ||
        Math.abs(buf.readInt32LE(8) - box.x - box.width) > 16
      )
        throw Error("The app limits how far it can resize.");
      return op === "snap_left" ? "Window on the left" : "Window on the right";
    };
  };
}
let windows;
function planWindow(app, op, area, platform = process.platform) {
  if (!Object.hasOwn(apps, app) || !operations.includes(op))
    throw Error("Unsupported window command");
  if (platform === "win32")
    return (windows ??= windowsBackend())(app, op, area);
  if (platform !== "darwin")
    throw Error("Window commands require Windows or macOS.");
  return async (check) => {
    const { x, y, width, height } = placement(op, area);
    const name = apps[app][1];
    const action =
      op === "close_window"
        ? 'click (first button of w whose subrole is "AXCloseButton")'
        : op === "minimize_window"
          ? 'set value of attribute "AXMinimized" of w to true'
          : op === "restore_window"
            ? 'set value of attribute "AXMinimized" of w to false'
            : `set value of attribute "AXMinimized" of w to false
       set size of w to {${width},${height}}
       set position of w to {${x},${y}}`;
    await check();
    await require("node:util")
      .promisify(require("node:child_process").execFile)(
        "/usr/bin/osascript",
        [
          "-e",
          `tell application "System Events" to tell process "${name}"
        if (count windows) is not 1 and not frontmost then error "Select one window"
        set w to window 1
        ${action}
      end tell`,
        ],
        { timeout: 4000 },
      )
      .catch(() => {
        throw Error("Select the app window and check Accessibility access.");
      });
    return "Window change requested";
  };
}
module.exports = {
  apps,
  operations,
  placement,
  choose,
  planWindow,
  windowCommand,
};
