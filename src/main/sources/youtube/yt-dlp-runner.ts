import { isStoppedOnRequest, PlainFailure } from "../../failures/plain-failure";
import type { HelperProgramProvider } from "../../helper-programs/helper-program-provider";
import { runProgram, type ProgramRunResult } from "../../processes/run-program";
import { createCommonArguments, createSignInArguments } from "./yt-dlp-arguments";

/** What running yt-dlp needs. */
export interface YtDlpRunnerDependencies {
  helperPrograms: HelperProgramProvider;
  /** The folder yt-dlp keeps what it can use again in. */
  cacheFolderPath: string;
  /** True where a run that YouTube refused may be made again with the browser's sign-in (a setting). */
  isSignInAllowed: () => boolean;
}

/** One run of yt-dlp. */
interface YtDlpRun {
  /** What this run is told to do (what every run is told is added). */
  runArguments: readonly string[];
  signal: AbortSignal;
  /** Called with every line yt-dlp writes on its standard output, as it writes it. */
  onStandardOutputLine?: (line: string) => void;
  /** False for a run whose standard output is read line by line and not needed afterwards. */
  isStandardOutputKept?: boolean;
  /** True for a run with the sign-in to YouTube of the user's browser (see `createSignInArguments`). */
  isSignedIn?: boolean;
}

/**
 * The environment variable that makes this app's own program run JavaScript as Node does, which is how
 * yt-dlp uses it.
 */
const RUN_AS_NODE_VARIABLE_NAME = "ELECTRON_RUN_AS_NODE";

/** Runs yt-dlp, and gives what goes with running it: its newer version, and ffmpeg. */
export class YtDlpRunner {
  constructor(private readonly dependencies: YtDlpRunnerDependencies) {}

  /**
   * Runs yt-dlp (fetching it first when the app doesn't have it yet) and returns how the run ended; an
   * exit code other than 0 is the caller's to read.
   */
  async run(run: YtDlpRun): Promise<ProgramRunResult> {
    const programPath = await this.dependencies.helperPrograms.getProgramPath("ytDlp", run.signal);
    const commonArguments = createCommonArguments({
      javaScriptRuntimePath: process.execPath,
      cacheFolderPath: this.dependencies.cacheFolderPath,
    });
    try {
      const signInArguments = run.isSignedIn ? createSignInArguments() : [];
      return await runProgram(
        programPath,
        [...commonArguments, ...signInArguments, ...run.runArguments],
        {
          signal: run.signal,
          environment: { [RUN_AS_NODE_VARIABLE_NAME]: "1" },
          isStandardOutputKept: run.isStandardOutputKept,
          onOutputLine: (line, output) => {
            if (output === "standard") {
              run.onStandardOutputLine?.(line);
            }
          },
        },
      );
    } catch (error) {
      if (isStoppedOnRequest(error)) {
        throw error;
      }
      throw new PlainFailure("yt-dlp couldn't be started.", { cause: error });
    }
  }

  /** True where a run that YouTube refused may be made again with the browser's sign-in. */
  isSignInAllowed(): boolean {
    return this.dependencies.isSignInAllowed();
  }

  /** Replaces yt-dlp with its newest version when there is a newer one. Returns true when it did. */
  updateIfNewer(signal: AbortSignal): Promise<boolean> {
    return this.dependencies.helperPrograms.updateIfNewer("ytDlp", signal);
  }

  /** Returns ffmpeg's file (fetching it first when the app doesn't have it yet). */
  getFfmpegPath(signal: AbortSignal): Promise<string> {
    return this.dependencies.helperPrograms.getProgramPath("ffmpeg", signal);
  }
}
