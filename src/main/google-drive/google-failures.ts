import { z } from "zod";
import { PlainFailure } from "../failures/plain-failure";
import { NETWORK_FILTER_BLOCK_REASON } from "../network/network-filter-block";
import { parseGoogleAnswer } from "./google-answers";

/** The statuses of refusals that pass by themselves: too much was asked, or Google has a problem now. */
const PASSING_STATUSES: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** What Google calls the refusals that pass by themselves, where their status doesn't tell. */
const PASSING_REASONS: ReadonlySet<string> = new Set([
  "rateLimitExceeded",
  "userRateLimitExceeded",
]);

/** What Google calls the refusal of a file that was downloaded often: it passes, but only after hours. */
const DOWNLOAD_PAUSE_REASON = "downloadQuotaExceeded";

/** The status of a refusal for good, and of Google's page that asks whether a program is at work. */
const FORBIDDEN_STATUS = 403;

/** How Google says why it refused. */
const REFUSAL_SCHEMA = z.object({
  error: z.object({ errors: z.array(z.object({ reason: z.string() })) }),
});

/** Google's refusal of a request; its message is a plain reason. */
export class GoogleRefusal extends PlainFailure {
  /**
   * @param status The answer's status, e.g. 403.
   * @param reason What Google calls the reason, e.g. "storageQuotaExceeded"; empty where it says none.
   */
  constructor(
    readonly status: number,
    private readonly reason: string,
  ) {
    super(describeRefusal(status, reason));
    this.name = "GoogleRefusal";
  }

  /** True when there is nothing of what was asked for (any more), or whoever asks can't see it. */
  get isNotFound(): boolean {
    return this.status === 404;
  }

  /** True when the account has no room for a file. */
  get isNoRoom(): boolean {
    return this.reason === "storageQuotaExceeded";
  }

  /** True when the same request may be granted a little later. */
  get isPassing(): boolean {
    return isPassingRefusal(this.status, this.reason);
  }
}

/** Thrown when Google can't be reached, or stopped answering. */
export class GoogleOutOfReach extends PlainFailure {}

/** Thrown when Google gives no more files for a while, as many were downloaded. */
class GoogleDownloadPause extends PlainFailure {}

/** Reads why Google refused a request, from its answer. */
export function readGoogleRefusal(status: number, answerText: string): PlainFailure {
  const answer = parseGoogleAnswer(answerText);
  const reason = REFUSAL_SCHEMA.safeParse(answer).data?.error.errors[0]?.reason ?? "";
  // Google Drive's own refusals are all JSON; a page says that it takes the app for a robot
  const isRobotPage = status === FORBIDDEN_STATUS && answer === undefined;
  return isRobotPage || reason === DOWNLOAD_PAUSE_REASON
    ? new GoogleDownloadPause("Google has paused downloads; try again later.")
    : new GoogleRefusal(status, reason);
}

/**
 * Returns the failure to throw for a request to Google that got no answer; the network filter's block is told
 * as it is, as trying again doesn't help there.
 */
export function toGoogleFailure(error: unknown): unknown {
  const isBlocked = error instanceof PlainFailure && error.message === NETWORK_FILTER_BLOCK_REASON;
  return isBlocked ? error : new GoogleOutOfReach("Google couldn't be reached.", { cause: error });
}

/** Returns true for a failure that may be over a little later, so the work can go on from where it was. */
export function isPassingFailure(error: unknown): boolean {
  return error instanceof GoogleOutOfReach || (error instanceof GoogleRefusal && error.isPassing);
}

function isPassingRefusal(status: number, reason: string): boolean {
  return PASSING_STATUSES.has(status) || PASSING_REASONS.has(reason);
}

function describeRefusal(status: number, reason: string): string {
  if (status === 401) {
    return "Google asks for a new sign-in.";
  }
  if (isPassingRefusal(status, reason)) {
    return "Google Drive is busy; try again later.";
  }
  return `Google Drive answered with an error (${reason === "" ? status : `${status}, ${reason}`}).`;
}
