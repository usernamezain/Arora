// Modular desktop tools: terminal execution (auto-detecting active File Explorer
// folder on Windows), clipboard read/write, and disk file/folder search.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { searchFiles } = require("./file-search");

function getActiveExplorerPath() {
  if (process.platform !== "win32") return Promise.resolve(os.homedir());
  const script = `
try {
  Add-Type @"
    using System;
    using System.Runtime.InteropServices;
    using System.Text;
    public class WinZ {
      [DllImport("user32.dll")] public static extern IntPtr GetTopWindow(IntPtr hWnd);
      [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);
      [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
      [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder sb, int max);
      [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder sb, int max);
    }
"@ -ErrorAction SilentlyContinue
  $shell = New-Object -ComObject Shell.Application
  $wins = @($shell.Windows() | Where-Object { $_.Document -and $_.Document.Folder -and $_.Document.Folder.Self -and $_.Document.Folder.Self.Path })
  if ($wins.Count -gt 0) {
    $hwnd = [WinZ]::GetTopWindow([IntPtr]::Zero)
    $sbClass = New-Object System.Text.StringBuilder 64
    $sbTitle = New-Object System.Text.StringBuilder 256
    while ($hwnd -ne [IntPtr]::Zero) {
      if ([WinZ]::IsWindowVisible($hwnd)) {
        [void][WinZ]::GetClassName($hwnd, $sbClass, 64)
        if ($sbClass.ToString() -eq "CabinetWClass") {
          $h = $hwnd.ToInt64()
          $matched = @($wins | Where-Object { $_.HWND -eq $h })
          if ($matched.Count -gt 0) {
            [void][WinZ]::GetWindowText($hwnd, $sbTitle, 256)
            $title = $sbTitle.ToString()
            $tab = $matched | Where-Object { $title -and $title.StartsWith($_.LocationName) } | Select-Object -First 1
            if (-not $tab) { $tab = $matched[-1] }
            $p = $tab.Document.Folder.Self.Path
            if ($p -and (Test-Path -LiteralPath $p)) { Write-Output $p; exit 0 }
          }
        }
      }
      $hwnd = [WinZ]::GetWindow($hwnd, 2)
    }
    $fallback = $wins[-1].Document.Folder.Self.Path
    if ($fallback -and (Test-Path -LiteralPath $fallback)) { Write-Output $fallback; exit 0 }
  }
} catch {}
[Environment]::GetFolderPath('Desktop')
`.trim();
  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", script],
      { timeout: 2000, windowsHide: true },
      (_err, stdout = "") => {
        const p = stdout.trim().split(/\r?\n/).pop()?.trim();
        resolve(p && fs.existsSync(p) ? p : os.homedir());
      },
    );
  });
}

function cleanCommand(raw) {
  let cmd = String(raw || "").trim();
  cmd = cmd.replace(/^run_command\|/i, "").trim();
  // Unwrap redundant powershell -Command "..." wrappers so quotes stay intact.
  const psWrap = /^(?:powershell(?:\.exe)?)\s+(?:-[a-z]+\s+)*-command\s+([\s\S]+)$/i.exec(cmd);
  if (psWrap) {
    let inner = psWrap[1].trim();
    if (
      (inner.startsWith('"') && inner.endsWith('"')) ||
      (inner.startsWith("'") && inner.endsWith("'"))
    ) {
      inner = inner.slice(1, -1);
    }
    cmd = inner;
  }
  return cmd;
}

function listDirBrief(dir, limit = 25) {
  try {
    return fs
      .readdirSync(dir)
      .slice(0, limit)
      .join(", ");
  } catch {
    return "";
  }
}

async function runTerminalCommand(command, { devlog } = {}) {
  const isWin = process.platform === "win32";
  const cwd = await getActiveExplorerPath();
  const finalCmd = cleanCommand(command);
  devlog?.("terminal", "run", { command: finalCmd, cwd: cwd || process.cwd() });
  const shellBin = isWin ? "powershell.exe" : "/bin/sh";
  const shellArgs = isWin
    ? ["-NoProfile", "-NonInteractive", "-Command", finalCmd]
    : ["-c", finalCmd];
  const out = await new Promise((resolve) => {
    execFile(
      shellBin,
      shellArgs,
      {
        cwd,
        timeout: 15000,
        maxBuffer: 512 * 1024,
        windowsHide: true,
      },
      (err, stdout = "", stderr = "") => {
        const combined = [stdout.trim(), stderr.trim()]
          .filter(Boolean)
          .join("\n")
          .slice(0, 3200);
        if (err && err.killed) {
          resolve(`Command timed out after 15s.\n${combined}`.trim());
        } else if (err) {
          const listing = cwd ? listDirBrief(cwd) : "";
          const hint = listing ? `\n[Files in ${cwd}: ${listing}]` : "";
          resolve(
            `Exit ${err.code ?? 1}:\n${combined || err.message}${hint}`.trim(),
          );
        } else {
          resolve(combined || "(command completed with no output)");
        }
      },
    );
  });
  devlog?.("terminal", "done", { length: out.length, cwd });
  const prefix = cwd ? `[cwd: ${cwd}] ` : "";
  return { out: prefix + out, cwd };
}

function readClipboardText(clipboard, devlog) {
  const text = (clipboard.readText() || "").slice(0, 4000);
  devlog?.("clipboard", "read", { length: text.length });
  return text ? `Clipboard contents:\n${text}` : "Clipboard is empty.";
}

function writeClipboardText(clipboard, text, devlog) {
  clipboard.writeText(text);
  devlog?.("clipboard", "write", { length: text.length });
  return "Copied to clipboard.";
}

function searchUserFiles(app, query, devlog) {
  const roots = ["desktop", "documents", "downloads", "pictures", "videos"]
    .map((name) => {
      try {
        return app.getPath(name);
      } catch {
        return null;
      }
    })
    .concat([os.homedir()])
    .filter(Boolean);
  const uniqueRoots = [...new Set(roots)];
  const matches = searchFiles(query, uniqueRoots);
  devlog?.("search_files", "results", {
    query,
    count: matches.length,
    top: matches[0]?.path || null,
  });
  return matches;
}

module.exports = {
  getActiveExplorerPath,
  cleanCommand,
  runTerminalCommand,
  readClipboardText,
  writeClipboardText,
  searchUserFiles,
};
