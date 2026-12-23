// Keeps the computer from falling asleep while an agent works on this project. Claude Code's hooks call
// it (.claude/settings.json): "start" when a message is sent, in the background, as it runs until it is
// stopped; "stop" when the reply is finished or interrupted.
// Usage: node tools/keep-awake/keep-awake.mjs start|stop
import { spawn } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** The longest one start keeps the computer awake, should no stop come. */
const LONGEST_AWAKE_MILLISECONDS = 3 * 60 * 60 * 1000;

/** Where the running helper's process id and start time are kept. */
const HELPER_RECORD_PATH = join(tmpdir(), "podtrackpack-keep-awake.json");

/**
 * A PowerShell helper that asks Windows to keep the computer on, not the screen
 * (SetThreadExecutionState: ES_CONTINUOUS | ES_SYSTEM_REQUIRED), until its input closes, which also
 * happens when the process that started it ends, however it ends. Closing the lid and the Sleep button
 * still work.
 */
const HELPER_SCRIPT = `
Add-Type -Namespace KeepAwake -Name Power -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
# 0x80000001 as an unsigned number (PowerShell reads the hexadecimal one as negative)
[void][KeepAwake.Power]::SetThreadExecutionState([uint32]2147483649)
[void][Console]::In.ReadLine()
`;

/** Keeps the computer awake until its helper is stopped or its time is up, in place of an earlier helper. */
function keepAwake() {
  stopHelper();
  const helper = spawn(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", HELPER_SCRIPT],
    { stdio: ["pipe", "ignore", "ignore"], windowsHide: true },
  );
  writeFileSync(
    HELPER_RECORD_PATH,
    JSON.stringify({ processId: helper.pid, startedAtMilliseconds: Date.now() }),
  );
  setTimeout(() => helper.stdin.end(), LONGEST_AWAKE_MILLISECONDS).unref();
}

/** Stops the running helper, if there is one; the process that started it then ends by itself. */
function stopHelper() {
  const record = readHelperRecord();
  rmSync(HELPER_RECORD_PATH, { force: true });
  if (record === null || isTimeUp(record)) {
    return;
  }
  try {
    process.kill(record.processId);
  } catch {
    // It ended already
  }
}

/** True once a helper's time is up: it has ended, and its process id may be another program's by now. */
function isTimeUp({ startedAtMilliseconds }) {
  return Date.now() - startedAtMilliseconds >= LONGEST_AWAKE_MILLISECONDS;
}

/** Reads the running helper's record; null when there is none. */
function readHelperRecord() {
  try {
    return JSON.parse(readFileSync(HELPER_RECORD_PATH, "utf8"));
  } catch {
    return null;
  }
}

const action = process.argv[2];
if (action === "start") {
  keepAwake();
} else if (action === "stop") {
  stopHelper();
} else {
  console.error("Usage: node tools/keep-awake/keep-awake.mjs start|stop");
  process.exitCode = 1;
}
