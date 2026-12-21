// Structured atomic file & folder operations resolved against the active
// File Explorer folder (or Desktop fallback), with Explorer reveal support.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const INVALID_CHARS = /[\0\r\n<>"|?*]/;

function defaultDesktop() {
  return path.join(os.homedir(), "Desktop");
}

function resolveTargetPath(rawTarget, baseDir) {
  const clean = String(rawTarget || "").trim();
  if (!clean) throw Error("Missing file or folder name");
  const root = baseDir && fs.existsSync(baseDir) ? baseDir : defaultDesktop();
  const isAbs = path.isAbsolute(clean);
  const resolved = path.resolve(root, clean);
  // Check only the filename/relative portion for forbidden Windows characters.
  const leaf = isAbs ? clean.slice(path.parse(clean).root.length) : clean;
  if (INVALID_CHARS.test(leaf.replace(/[\\/]/g, ""))) {
    throw Error("Invalid characters in path");
  }
  return resolved;
}

function revealInExplorer(targetPath, isDir = false) {
  if (process.platform !== "win32") return;
  const args = isDir ? [targetPath] : [`/select,${targetPath}`];
  const child = spawn("explorer.exe", args, {
    detached: true,
    stdio: "ignore",
    windowsHide: false,
  });
  child.unref();
}

function createFile(rawTarget, { baseDir, content = "", reveal = true } = {}) {
  const fullPath = resolveTargetPath(rawTarget, baseDir);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  if (!fs.existsSync(fullPath) || content) {
    fs.writeFileSync(fullPath, String(content || ""), "utf8");
  }
  if (reveal) revealInExplorer(fullPath, false);
  return {
    path: fullPath,
    dir: path.dirname(fullPath),
    name: path.basename(fullPath),
  };
}

function createFolder(rawTarget, { baseDir, reveal = true } = {}) {
  const fullPath = resolveTargetPath(rawTarget, baseDir);
  fs.mkdirSync(fullPath, { recursive: true });
  if (reveal) revealInExplorer(fullPath, true);
  return {
    path: fullPath,
    dir: path.dirname(fullPath),
    name: path.basename(fullPath),
  };
}

async function openTargetPath(rawTarget, { baseDir, shell } = {}) {
  const fullPath = resolveTargetPath(rawTarget, baseDir);
  if (!fs.existsSync(fullPath)) {
    throw Error(`Path does not exist: ${fullPath}`);
  }
  const isDir = fs.statSync(fullPath).isDirectory();
  if (process.platform === "win32" && isDir) {
    revealInExplorer(fullPath, true);
    return { path: fullPath, isDir: true };
  }
  if (shell?.openPath) {
    const err = await shell.openPath(fullPath);
    if (err) throw Error(err);
  }
  return { path: fullPath, isDir };
}

module.exports = {
  resolveTargetPath,
  revealInExplorer,
  createFile,
  createFolder,
  openTargetPath,
};
