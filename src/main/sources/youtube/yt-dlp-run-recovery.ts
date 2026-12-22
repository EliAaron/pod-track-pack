import { isStoppedOnRequest, PlainFailure } from "../../failures/plain-failure";
import { RefusedForNowFailure } from "../../failures/refused-for-now-failure";
import { NETWORK_FILTER_BLOCK_REASON } from "../../network/network-filter-block";
import { fetchWebText } from "../../network/web-requests";
import type { ProgramRunResult } from "../../processes/run-program";
import {
  describeYtDlpFailure,
  readYtDlpFailure,
  type YtDlpFailure,
  type YtDlpSubjectNoun,
} from "./yt-dlp-failures";

/** Added to the reason of a refusal that came with the browser's sign-in too. */
const SIGNED_IN_REFUSAL_NOTE = "Firefox's sign-in to YouTube didn't change that.";

/** What a run of yt-dlp was about. */
export interface RunSubject {
  /** What the user calls it, for a failure's words. */
  noun: YtDlpSubjectNoun;
  /** The address yt-dlp asked YouTube for it by, which the network filter may have blocked. */
  requestedAddress: string;
}

/** How one try of a run is made. */
export interface RunAttempt {
  /** True for a try with the sign-in to YouTube of the user's browser (see `createSignInArguments`). */
  isSignedIn: boolean;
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

/** What the recovery works with: yt-dlp's newer version, and whether it may sign in to YouTube. */
interface RecoveryHelpers {
  /** Replaces yt-dlp with its newer version, where one is out; returns true when it did. */
  updateIfNewer(signal: AbortSignal): Promise<boolean>;
  /** True where a try that YouTube refused may be made again with the browser's sign-in. */
  isSignInAllowed(): boolean;
}

/**
 * Makes a try of a run, and where it fails for a reason that is not the video's or the list's own:
 * - tells so plainly when the network filter blocked the request;
 * - where YouTube asks this computer to sign in, tries again with the browser's sign-in, where that is
 *   allowed; a refusal that stays fails with a `RefusedForNowFailure` (it may pass by itself);
 * - otherwise tries once more with yt-dlp's newer version, when one is out (YouTube changes often, and
 *   an outdated yt-dlp fails in many ways).
 *
 * @param tryRun Makes one try, from its start, in the way the attempt says.
 * @returns The result of the try that ended well. Fails with a plain reason when none did.
 */
export async function runWithRecovery<Result>(
  tryRun: (attempt: RunAttempt) => Promise<RunOutcome<Result>>,
  subject: RunSubject,
  helpers: RecoveryHelpers,
  signal: AbortSignal,
): Promise<Result> {
  let attempt: RunAttempt = { isSignedIn: false };
  let outcome = await tryRun(attempt);
  if (outcome.isDone) {
    return outcome.result;
  }
  if (outcome.failure.cause === "plain") {
    throw createFailure(outcome, subject, attempt);
  }
  await failIfFilterBlocked(subject, signal);
  if (outcome.failure.cause === "refused" && helpers.isSignInAllowed()) {
    attempt = { isSignedIn: true };
    outcome = await tryRun(attempt);
  }
  const isWorthUpdating = !outcome.isDone && outcome.failure.cause !== "plain";
  if (isWorthUpdating && (await helpers.updateIfNewer(signal))) {
    outcome = await tryRun(attempt);
  }
  if (outcome.isDone) {
    return outcome.result;
  }
  throw createFailure(outcome, subject, attempt);
}

/**
 * Makes the failure of a try that failed: one that may pass by itself where YouTube refused. What yt-dlp
 * wrote is logged where the reason is not plain.
 */
function createFailure(
  outcome: Extract<RunOutcome<never>, { isDone: false }>,
  subject: RunSubject,
  attempt: RunAttempt,
): PlainFailure {
  if (outcome.failure.cause !== "plain") {
    console.error(`yt-dlp failed on a ${subject.noun}.`, outcome.errorOutput);
  }
  const reason = describeYtDlpFailure(outcome.failure, subject.noun);
  if (outcome.failure.cause === "refused") {
    return new RefusedForNowFailure(
      attempt.isSignedIn ? `${reason} ${SIGNED_IN_REFUSAL_NOTE}` : reason,
    );
  }
  return new PlainFailure(reason);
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
