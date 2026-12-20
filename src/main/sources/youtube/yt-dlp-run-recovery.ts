import { isStoppedOnRequest, PlainFailure } from "../../failures/plain-failure";
import { NETWORK_FILTER_BLOCK_REASON } from "../../network/network-filter-block";
import { fetchWebText } from "../../network/web-requests";
import type { ProgramRunResult } from "../../processes/run-program";
import {
  describeYtDlpFailure,
  readYtDlpFailure,
  type YtDlpFailure,
  type YtDlpSubjectNoun,
} from "./yt-dlp-failures";

/** What a run of yt-dlp was about. */
export interface RunSubject {
  /** What the user calls it, for a failure's words. */
  noun: YtDlpSubjectNoun;
  /** The address yt-dlp asked YouTube for it by, which the network filter may have blocked. */
  requestedAddress: string;
}

/** How one try of a run ended: with its result, or with why yt-dlp failed. */
export type RunOutcome<Result> =
  { isDone: true; result: Result } | { isDone: false; failure: YtDlpFailure; errorOutput: string };

/** Returns the outcome of a try that ended with its result. */
export function done<Result>(result: Result): RunOutcome<Result> {
  return { isDone: true, result };
}

/** Returns the outcome of a try whose run ended with an error. */
export function failed(run: Pick<ProgramRunResult, "errorOutput">): RunOutcome<never> {
  return {
    isDone: false,
    failure: readYtDlpFailure(run.errorOutput),
    errorOutput: run.errorOutput,
  };
}

/** Returns the outcome of a try whose run ended well but wrote something that can't be read. */
export function failedToRead(): RunOutcome<never> {
  return {
    isDone: false,
    failure: { cause: "unknown", detail: "its answer can't be read" },
    errorOutput: "",
  };
}

/** What can replace yt-dlp with its newer version. */
interface YtDlpUpdater {
  updateIfNewer(signal: AbortSignal): Promise<boolean>;
}

/**
 * Makes a try of a run, and where it fails for a reason that is not the video's or the list's own:
 * - tells so plainly when the network filter blocked the request;
 * - otherwise tries once more with yt-dlp's newer version, when one is out (YouTube changes often, and
 *   an outdated yt-dlp fails in many ways).
 *
 * @param tryRun Makes one try, from its start.
 * @returns The result of the try that ended well. Fails with a plain reason when none did.
 */
export async function runWithRecovery<Result>(
  tryRun: () => Promise<RunOutcome<Result>>,
  subject: RunSubject,
  updater: YtDlpUpdater,
  signal: AbortSignal,
): Promise<Result> {
  const firstOutcome = await tryRun();
  if (firstOutcome.isDone) {
    return firstOutcome.result;
  }
  if (firstOutcome.failure.cause === "plain") {
    throw createFailure(firstOutcome, subject);
  }
  await failIfFilterBlocked(subject, signal);
  const lastOutcome = (await updater.updateIfNewer(signal)) ? await tryRun() : firstOutcome;
  if (lastOutcome.isDone) {
    return lastOutcome.result;
  }
  throw createFailure(lastOutcome, subject);
}

/** Makes the failure of a try that failed; what yt-dlp wrote is logged where the reason is not plain. */
function createFailure(
  outcome: Extract<RunOutcome<never>, { isDone: false }>,
  subject: RunSubject,
): PlainFailure {
  if (outcome.failure.cause !== "plain") {
    console.error(`yt-dlp failed on a ${subject.noun}.`, outcome.errorOutput);
  }
  return new PlainFailure(describeYtDlpFailure(outcome.failure, subject.noun));
}

/**
 * Asks for the address as yt-dlp did, and fails when the answer is the network filter's block page. Any
 * other answer says nothing of the filter, and yt-dlp's own words stand.
 */
async function failIfFilterBlocked(subject: RunSubject, signal: AbortSignal): Promise<void> {
  try {
    await fetchWebText(subject.requestedAddress, { signal });
  } catch (error) {
    if (isStoppedOnRequest(error)) {
      throw error;
    }
    if (error instanceof PlainFailure && error.message === NETWORK_FILTER_BLOCK_REASON) {
      throw new PlainFailure(`The network filter blocked this ${subject.noun}.`, { cause: error });
    }
  }
}
