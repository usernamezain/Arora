const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");

const { ActivityJournal, SEVEN_DAYS_MS } = require("../app/memory/activity-journal");
const { LiveContext } = require("../app/context/live-context");
const { createFile, createFolder, openTargetPath } = require("../app/files/file-ops");
const { matchFastIntent } = require("../app/fastpath/intent-router");
const { cleanCommand } = require("../app/terminal-tools");
const { ProactiveCheckIn, pickCheckInLine } = require("../app/companion/proactive-checkin");
const { local, validate } = require("../app/commands");

test("ActivityJournal records, searches, and prunes entries older than 7 days", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "arora-journal-"));
  const file = path.join(dir, "journal.json");
  let clock = 1_000_000_000;
  try {
    const journal = new ActivityJournal(file, () => clock);
    journal.record({
      kind: "create_file",
      summary: "Created report.txt",
      targetPath: "C:\\Docs\\report.txt",
    });
    clock += SEVEN_DAYS_MS + 1000;
    journal.record({
      kind: "create_folder",
      summary: "Created Invoices",
      targetPath: "C:\\Docs\\Invoices",
    });
    const reloaded = new ActivityJournal(file, () => clock);
    const items = reloaded.recent(10);
    assert.equal(items.length, 1);
    assert.equal(items[0].summary, "Created Invoices");
    assert.equal(reloaded.find("invoices").length, 1);
    assert.equal(reloaded.find("report").length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("LiveContext caches folder lookups and formats compact prompt prefix", async () => {
  let calls = 0;
  const ctx = new LiveContext({
    getFrontApp: () => "File Explorer",
    getExplorerPath: async () => {
      calls++;
      return "C:\\Users\\Test\\Downloads";
    },
    journal: { formatForPrompt: () => "Created note.txt" },
    cacheTtlMs: 5000,
  });
  const prefix1 = await ctx.formatPrefix();
  const prefix2 = await ctx.formatPrefix();
  assert.equal(calls, 1);
  assert.match(prefix1, /Active app: File Explorer/);
  assert.match(prefix1, /Explorer folder: C:\\Users\\Test\\Downloads/);
  assert.match(prefix1, /Recent: Created note\.txt/);
  assert.equal(prefix1, prefix2);
});

test("file-ops creates files, folders, and opens existing paths inside baseDir", async () => {
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), "arora-files-"));
  try {
    const folder = createFolder("Projects/Demo", { baseDir, reveal: false });
    assert.equal(fs.existsSync(folder.path), true);
    const file = createFile("Projects/Demo/todo.txt", {
      baseDir,
      content: "hello",
      reveal: false,
    });
    assert.equal(fs.readFileSync(file.path, "utf8"), "hello");
    const opened = await openTargetPath("Projects/Demo/todo.txt", {
      baseDir,
      shell: { openPath: async () => "" },
    });
    assert.equal(opened.path, file.path);
  } finally {
    fs.rmSync(baseDir, { recursive: true, force: true });
  }
});

test("fast-path intent router and commands.js handle file, folder, clipboard, and activity", () => {
  assert.deepEqual(matchFastIntent("create file budget.txt"), {
    action: "create_file",
    text: "budget.txt",
  });
  assert.deepEqual(matchFastIntent("new folder Receipts"), {
    action: "create_folder",
    text: "Receipts",
  });
  assert.deepEqual(matchFastIntent("what's on my clipboard"), {
    action: "read_clipboard",
  });
  assert.deepEqual(local("create file hello.txt"), {
    action: "create_file",
    text: "hello.txt",
  });
  validate([
    { action: "create_file", text: "notes.txt" },
    { action: "create_folder", text: "Work" },
    { action: "open_path", text: "notes.txt" },
    { action: "recent_activity", text: "notes" },
  ]);
  assert.equal(
    cleanCommand('run_command|powershell -Command "Get-ChildItem -Name"'),
    "Get-ChildItem -Name",
  );
});

test("ProactiveCheckIn nudges when idle and respects cooldown and busy state", async () => {
  let clock = 10_000;
  const nudges = [];
  let busy = false;
  const companion = new ProactiveCheckIn({
    enabled: () => true,
    isBusy: () => busy,
    getSnapshot: async () => ({ app: "Google Chrome", folder: "" }),
    onNudge: (line) => nudges.push(line),
    idleMs: 45_000,
    cooldownMs: 120_000,
    now: () => clock,
  });
  assert.equal(await companion.tick(), null);
  clock += 50_000;
  const line = await companion.tick();
  assert.match(line, /Google Chrome/);
  assert.equal(nudges.length, 1);
  // Cooldown prevents spamming immediately after.
  clock += 50_000;
  assert.equal(await companion.tick(), null);
  // Busy resets idle timer.
  busy = true;
  clock += 100_000;
  assert.equal(await companion.tick(), null);
  assert.match(pickCheckInLine({ app: "VS Code" }), /VS Code/);
});
