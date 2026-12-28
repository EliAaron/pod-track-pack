import { net } from "electron";
import { isStoppedOnRequest, PlainFailure, StoppedOnRequest } from "../failures/plain-failure";

// Everything the app itself fetches from the web goes through here: Electron's `net.fetch` (Chromium's
// network, which trusts the Windows certificate store), so requests pass this computer's network filter
// as a browser's do. A failure is thrown as a `PlainFailure` with a reason the user can read.

/**
 * How long an address may take to start answering (its answer's headers). Reading what the answer brings
 * then takes as long as it needs, as long as it keeps arriving.
 */
const ANSWER_TIMEOUT_MILLISECONDS = 30_000;

/** How long an answer (a page, or a file being downloaded) may go without anything arriving. */
const STALLED_ANSWER_MILLISECONDS = 60_000;

/** Options of a request. */
export interface WebRequestOptions {
  /** What is asked for, e.g. "POST"; "GET" when not given. */
  method?: string;
  headers?: Record<string, string>;
  /** What is sent with the request; nothing when not given. */
  body?: string;
  /** Stops the request (it then fails with `StoppedOnRequest`). */
  signal?: AbortSignal;
  /** Answer statuses other than success that the caller handles itself, e.g. 304 (not changed). */
  acceptedStatuses?: readonly number[];
  /** The plain reasons of failures whose statuses mean something particular to the caller, e.g. of 404. */
  statusReasons?: Readonly<Record<number, string>>;
}

/**
 * Sends a request and returns its answer once its headers arrive; fails plainly when they don't arrive in
 * time. The time limit ends with the wait: the signal stays with the answer's content, which only the
 * caller's signal stops.
 */
export async function requestAddress(url: string, options: WebRequestOptions): Promise<Response> {
  const answerWait = new AbortController();
  const answerTimer = setTimeout(() => answerWait.abort(), ANSWER_TIMEOUT_MILLISECONDS);
  const signal = options.signal
    ? AbortSignal.any([options.signal, answerWait.signal])
    : answerWait.signal;
  try {
    const { method, headers, body } = options;
    return await net.fetch(url, { method, headers, body, signal, redirect: "follow" });
  } catch (error) {
    if (answerWait.signal.aborted && !options.signal?.aborted) {
      throw new PlainFailure(`${describeHost(url)} didn't answer.`, { cause: error });
    }
    throw toPlainFailure(error, url, options.signal);
  } finally {
    clearTimeout(answerTimer);
  }
}

/** Fails plainly when an answer is neither a success nor one of the statuses the caller handles itself. */
export function requireAcceptedStatus(
  response: Response,
  url: string,
  options: WebRequestOptions,
): void {
  if (!response.ok && !options.acceptedStatuses?.includes(response.status)) {
    const reason = options.statusReasons?.[response.status];
    throw reason === undefined
      ? createStatusFailure(response.status, url)
      : new PlainFailure(reason);
  }
}

/** Returns the failure of an address that answered with an error. */
export function createStatusFailure(status: number, url: string): PlainFailure {
  return new PlainFailure(`${describeHost(url)} answered with an error (${status}).`);
}

/** Reads how many bytes a "Content-Length" header says are coming; null where it doesn't say. */
export function readStatedLength(contentLength: string | null): number | null {
  const statedLength = Number(contentLength);
  return Number.isFinite(statedLength) && statedLength > 0 ? statedLength : null;
}

/** Watches an answer for going quiet: its signal stops the request when nothing arrives for long. */
export interface StallWatch {
  signal: AbortSignal;
  readonly hasStalled: boolean;
  noteProgress: () => void;
  stop: () => void;
}

/** Starts watching an answer; stop the watch once the answer is read. */
export function createStallWatch(outerSignal: AbortSignal | undefined): StallWatch {
  const stallController = new AbortController();
  let hasStalled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const restartTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      hasStalled = true;
      stallController.abort();
    }, STALLED_ANSWER_MILLISECONDS);
  };
  restartTimer();
  return {
    signal: outerSignal
      ? AbortSignal.any([outerSignal, stallController.signal])
      : stallController.signal,
    get hasStalled() {
      return hasStalled;
    },
    noteProgress: restartTimer,
    stop: () => clearTimeout(timer),
  };
}

/** The plain reasons of Chromium's network errors, by the error's code. */
const NETWORK_ERROR_REASONS: readonly (readonly [codePattern: RegExp, reason: string])[] = [
  [/ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_ADDRESS_UNREACHABLE/, "No connection."],
  [/ERR_NAME_NOT_RESOLVED/, "The address wasn't found."],
  [
    /ERR_CONNECTION_(?:RESET|CLOSED|ABORTED)|ERR_CONTENT_LENGTH_MISMATCH|ERR_INCOMPLETE_CHUNKED_ENCODING/,
    "The connection was cut off.",
  ],
  [/ERR_CONNECTION_|ERR_EMPTY_RESPONSE|ERR_TIMED_OUT/, "The address couldn't be reached."],
  [/ERR_CERT_|ERR_SSL_/, "The connection couldn't be trusted (certificate)."],
  [/ERR_INVALID_URL|ERR_UNKNOWN_URL_SCHEME/, "This is not a web address."],
];

/**
 * Turns whatever a request threw into a failure with a plain reason. It is a stop on request only when
 * the caller's own signal stopped it: any other stop is a failure.
 */
export function toPlainFailure(
  error: unknown,
  url: string,
  signal: AbortSignal | undefined,
): Error {
  if (error instanceof PlainFailure || error instanceof StoppedOnRequest) {
    return error;
  }
  if (signal?.aborted) {
    return new StoppedOnRequest();
  }
  if (isStoppedOnRequest(error)) {
    return new PlainFailure(`The connection to ${describeHost(url)} was cut off.`, {
      cause: error,
    });
  }
  const message = error instanceof Error ? error.message : String(error);
  const knownReason = NETWORK_ERROR_REASONS.find(([codePattern]) => codePattern.test(message));
  return new PlainFailure(
    knownReason ? knownReason[1] : `${describeHost(url)} couldn't be reached (${message}).`,
    { cause: error },
  );
}

/** Returns an address's host for a message, e.g. "feeds.megaphone.fm"; "The address" when it has none. */
export function describeHost(url: string): string {
  return URL.canParse(url) ? new URL(url).host : "The address";
}
