import type { Readable } from "node:stream";
import { isStoppedOnRequest, PlainFailure } from "../failures/plain-failure";
import { runProgram, type ProgramRunResult } from "../processes/run-program";

/** How ffmpeg's arguments name its standard input as an input, for a run given `FfmpegRunOptions.input`. */
export const FFMPEG_STANDARD_INPUT = "pipe:0";

/** Options of a run of ffmpeg. */
interface FfmpegRunOptions {
  /** Stops the run (it then fails with `StoppedOnRequest`). */
  signal?: AbortSignal;
  /**
   * Called with every line ffmpeg writes on its standard output (where a run is told to write its
   * progress), as it writes it; the result then holds no standard output.
   */
  onStandardOutputLine?: (line: string) => void;
  /** What ffmpeg reads where its arguments name `FFMPEG_STANDARD_INPUT` as an input. */
  input?: Readable;
}

/**
 * Runs ffmpeg and returns how the run ended (ffmpeg writes its report to the error output). An exit code
 * other than 0 is the caller's to read; not being able to start ffmpeg at all fails plainly.
 */
export async function runFfmpeg(
  ffmpegPath: string,
  ffmpegArguments: readonly string[],
  { signal, onStandardOutputLine, input }: FfmpegRunOptions = {},
): Promise<ProgramRunResult> {
  try {
    return await runProgram(ffmpegPath, ffmpegArguments, {
      signal,
      standardInput: input,
      isStandardOutputKept: onStandardOutputLine === undefined,
      onOutputLine: (line, output) => {
        if (output === "standard") {
          onStandardOutputLine?.(line);
        }
      },
    });
  } catch (error) {
    if (isStoppedOnRequest(error)) {
      throw error;
    }
    throw new PlainFailure("ffmpeg couldn't be started.", { cause: error });
  }
}
