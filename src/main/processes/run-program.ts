import { spawn, type ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";
import { StoppedOnRequest } from "../failures/plain-failure";

/** Which of a program's two outputs a line came from. */
type ProgramOutput = "standard" | "error";

/** Options of running a program. */
interface ProgramRunOptions {
  /** Stops the program and everything it started (the run then fails with `StoppedOnRequest`). */
  signal?: AbortSignal;
  /** Variables added to this app's own environment for the program. */
  environment?: Record<string, string>;
  workingFolderPath?: string;
  /** Called with every line the program writes, as it writes it. */
  onOutputLine?: (line: string, output: ProgramOutput) => void;
  /**
   * False leaves the standard output out of the result, for a program whose long output is read line by
   * line instead (the error output is always kept).
   */
  isStandardOutputKept?: boolean;
}

/** How a program's run ended. */
export interface ProgramRunResult {
  /** Null when Windows ended the program without a code. */
  exitCode: number | null;
  standardOutput: string;
  errorOutput: string;
}

/**
 * Runs a program without a window and waits for it to end, reading its outputs as UTF-8 text. An exit
 * code other than 0 is not a failure here: the caller reads the result. Fails when the program can't be
 * started, and with `StoppedOnRequest` when the signal stopped it.
 */
export function runProgram(
  programPath: string,
  programArguments: readonly string[],
  options: ProgramRunOptions = {},
): Promise<ProgramRunResult> {
  const { signal, isStandardOutputKept = true } = options;
  if (signal?.aborted) {
    return Promise.reject(new StoppedOnRequest());
  }
  return new Promise((resolve, reject) => {
    const program = spawn(programPath, [...programArguments], {
      cwd: options.workingFolderPath,
      env: { ...process.env, ...options.environment },
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const outputLines: Record<ProgramOutput, string[]> = { standard: [], error: [] };
    const collectLine = (line: string, output: ProgramOutput) => {
      if (output === "error" || isStandardOutputKept) {
        outputLines[output].push(line);
      }
      options.onOutputLine?.(line, output);
    };
    readLines(program.stdout, (line) => collectLine(line, "standard"));
    readLines(program.stderr, (line) => collectLine(line, "error"));

    const stopProgram = () => stopProcessTree(program);
    signal?.addEventListener("abort", stopProgram, { once: true });
    program.once("error", (error) => {
      signal?.removeEventListener("abort", stopProgram);
      reject(error);
    });
    program.once("close", (exitCode) => {
      signal?.removeEventListener("abort", stopProgram);
      if (signal?.aborted) {
        reject(new StoppedOnRequest());
      } else {
        resolve({
          exitCode,
          standardOutput: outputLines.standard.join("\n"),
          errorOutput: outputLines.error.join("\n"),
        });
      }
    });
  });
}

/** Calls the listener with every line of a program's output. */
function readLines(output: NodeJS.ReadableStream | null, onLine: (line: string) => void): void {
  if (output) {
    output.setEncoding("utf-8");
    createInterface({ input: output, crlfDelay: Infinity }).on("line", onLine);
  }
}

/**
 * Ends a program together with the programs it started (Windows' own `taskkill`; ending the program
 * alone would leave those running).
 */
function stopProcessTree(program: ChildProcess): void {
  if (program.pid === undefined || program.exitCode !== null) {
    return;
  }
  const taskKill = spawn("taskkill", ["/PID", String(program.pid), "/T", "/F"], {
    windowsHide: true,
    stdio: "ignore",
  });
  // Without `taskkill` (it is part of Windows), at least the program itself is ended
  taskKill.once("error", () => program.kill());
}
