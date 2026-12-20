import { isStoppedOnRequest, PlainFailure } from "../failures/plain-failure";
import { runProgram, type ProgramRunResult } from "../processes/run-program";

/**
 * Runs ffmpeg and returns how the run ended (ffmpeg writes its report to the error output). An exit code
 * other than 0 is the caller's to read; not being able to start ffmpeg at all fails plainly.
 *
 * @param onStandardOutputLine - Called with every line ffmpeg writes on its standard output (where a run
 * is told to write its progress), as it writes it; the result then holds no standard output.
 */
export async function runFfmpeg(
  ffmpegPath: string,
  ffmpegArguments: readonly string[],
  signal?: AbortSignal,
  onStandardOutputLine?: (line: string) => void,
): Promise<ProgramRunResult> {
  try {
    return await runProgram(ffmpegPath, ffmpegArguments, {
      signal,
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
