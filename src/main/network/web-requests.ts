import { app, net } from "electron";
import { createWriteStream } from "node:fs";
import { Readable, Transform, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { isStoppedOnRequest, PlainFailure, StoppedOnRequest } from "../failures/plain-failure";
import { isNetworkFilterBlockPage, NETWORK_FILTER_BLOCK_REASON } from "./network-filter-block";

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

/** How much of an answer is read to see what a page that came instead of a file says. */
const PAGE_SAMPLE_BYTES = 8192;

/** Options of a request. */
interface WebRequestOptions {
  headers?: Record<string, string>;
  /** Stops the request (it then fails with `StoppedOnRequest`). */
  signal?: AbortSignal;
  /** Answer statuses other than success that the caller handles itself, e.g. 304 (not changed). */
  acceptedStatuses?: readonly number[];
}

/** An address's answer, read as text. */
interface WebTextAnswer {
  status: number;
  headers: Headers;
  text: string;
  /** The address that answered, after redirects. */
  url: string;
}

/**
 * Makes the app's requests name a plain browser, without the app's own name and Electron's (some hosts
 * answer those differently). Call once, before the first request.
 */
export function useBrowserUserAgent(): void {
  app.userAgentFallback = app.userAgentFallback
    .replace(/\sElectron\/\S+/, "")
    .replace(new RegExp(`\\s${escapeForPattern(app.getName())}/\\S+`), "");
}

/**
 * Fetches an address and returns its answer as text. Fails plainly on anything but success, and when the
 * answer stops arriving for a long while.
 */
export async function fetchWebText(
  url: string,
  options: WebRequestOptions = {},
): Promise<WebTextAnswer> {
  const stallWatch = createStallWatch(options.signal);
  try {
    const response = await requestAddress(url, { ...options, signal: stallWatch.signal });
    const text = await readAnswerText(response, stallWatch);
    if (isNetworkFilterBlockPage(text)) {
      throw new PlainFailure(NETWORK_FILTER_BLOCK_REASON);
    }
    requireAcceptedStatus(response, url, options);
    return { status: response.status, headers: response.headers, text, url: response.url || url };
  } catch (error) {
    throw stallWatch.hasStalled
      ? new PlainFailure(`${describeHost(url)} stopped sending its answer.`, { cause: error })
      : toPlainFailure(error, url, options.signal);
  } finally {
    stallWatch.stop();
  }
}

/** Fetches an address whose answer is JSON, and returns it parsed. */
export async function fetchWebJson(url: string, options: WebRequestOptions = {}): Promise<unknown> {
  const answer = await fetchWebText(url, options);
  try {
    return JSON.parse(answer.text) as unknown;
  } catch (error) {
    throw new PlainFailure(`${describeHost(url)} gave an answer that can't be read.`, {
      cause: error,
    });
  }
}

/** How far a download is. */
export interface DownloadProgress {
  receivedBytes: number;
  /** Null when the address doesn't say how much is coming. */
  totalBytes: number | null;
}

/** Options of a download. */
interface WebDownloadOptions extends Pick<WebRequestOptions, "headers" | "signal"> {
  /** Called as the download goes on (often; throttle where it drives a display). */
  onProgress?: (progress: DownloadProgress) => void;
}

/** What a finished download was. */
interface WebDownloadResult {
  /** The answer's stated type, e.g. "audio/mpeg"; null when it stated none. */
  contentType: string | null;
  sizeBytes: number;
  /** The address the file came from, after redirects. */
  url: string;
}

/**
 * Downloads an address into a file (replacing it). Fails plainly when the address answers with an error
 * or with a web page instead of a file, and when nothing arrives for a long while.
 */
export async function downloadWebFile(
  url: string,
  filePath: string,
  options: WebDownloadOptions = {},
): Promise<WebDownloadResult> {
  const stallWatch = createStallWatch(options.signal);
  try {
    const response = await requestAddress(url, { ...options, signal: stallWatch.signal });
    requireAcceptedStatus(response, url, {});
    const contentType = response.headers.get("content-type");
    if (contentType?.startsWith("text/html")) {
      throw await describePageInsteadOfFile(response);
    }
    const sizeBytes = await writeAnswerToFile(response, filePath, stallWatch, options.onProgress);
    return { contentType, sizeBytes, url: response.url || url };
  } catch (error) {
    throw stallWatch.hasStalled
      ? new PlainFailure("The download stopped arriving.", { cause: error })
      : toPlainFailure(error, url, options.signal);
  } finally {
    stallWatch.stop();
  }
}

/**
 * Sends a request and returns its answer once its headers arrive; fails plainly when they don't arrive in
 * time. The time limit ends with the wait: the signal stays with the answer's content, which only the
 * caller's signal stops.
 */
async function requestAddress(url: string, options: WebRequestOptions): Promise<Response> {
  const answerWait = new AbortController();
  const answerTimer = setTimeout(() => answerWait.abort(), ANSWER_TIMEOUT_MILLISECONDS);
  const signal = options.signal
    ? AbortSignal.any([options.signal, answerWait.signal])
    : answerWait.signal;
  try {
    return await net.fetch(url, { headers: options.headers, signal, redirect: "follow" });
  } catch (error) {
    if (answerWait.signal.aborted && !options.signal?.aborted) {
      throw new PlainFailure(`${describeHost(url)} didn't answer.`, { cause: error });
    }
    throw toPlainFailure(error, url, options.signal);
  } finally {
    clearTimeout(answerTimer);
  }
}

/** Reads an answer's content as text, telling the stall watch about everything that arrives. */
async function readAnswerText(response: Response, stallWatch: StallWatch): Promise<string> {
  if (!response.body) {
    return "";
  }
  const chunks: Buffer[] = [];
  const collector = new Writable({
    write(chunk: Buffer, _encoding, takeNext) {
      stallWatch.noteProgress();
      chunks.push(chunk);
      takeNext();
    },
  });
  await pipeline(Readable.fromWeb(response.body), collector);
  // As `Response.text()` reads it: UTF-8, without a leading byte order mark
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function requireAcceptedStatus(response: Response, url: string, options: WebRequestOptions): void {
  if (!response.ok && !options.acceptedStatuses?.includes(response.status)) {
    throw new PlainFailure(`${describeHost(url)} answered with an error (${response.status}).`);
  }
}

/** Says why a page came where a file was expected: the filter's block, or just a page. */
async function describePageInsteadOfFile(response: Response): Promise<PlainFailure> {
  const sample = (await response.text()).slice(0, PAGE_SAMPLE_BYTES);
  return new PlainFailure(
    isNetworkFilterBlockPage(sample)
      ? NETWORK_FILTER_BLOCK_REASON
      : "The address gave a web page instead of a file.",
  );
}

/** Writes an answer's content to a file, reporting how far it is; returns the bytes written. */
async function writeAnswerToFile(
  response: Response,
  filePath: string,
  stallWatch: StallWatch,
  onProgress: WebDownloadOptions["onProgress"],
): Promise<number> {
  if (!response.body) {
    throw new PlainFailure("The address gave an empty answer.");
  }
  const statedLength = Number(response.headers.get("content-length"));
  const totalBytes = Number.isFinite(statedLength) && statedLength > 0 ? statedLength : null;
  let receivedBytes = 0;
  const progressCounter = new Transform({
    transform(chunk: Buffer, _encoding, passOn) {
      receivedBytes += chunk.length;
      stallWatch.noteProgress();
      onProgress?.({ receivedBytes, totalBytes });
      passOn(null, chunk);
    },
  });
  const content = Readable.fromWeb(response.body);
  await pipeline(content, progressCounter, createWriteStream(filePath));
  return receivedBytes;
}

/** Watches an answer for going quiet: its signal stops the request when nothing arrives for long. */
interface StallWatch {
  signal: AbortSignal;
  readonly hasStalled: boolean;
  noteProgress: () => void;
  stop: () => void;
}

function createStallWatch(outerSignal: AbortSignal | undefined): StallWatch {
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
  [/ERR_CONNECTION_|ERR_EMPTY_RESPONSE|ERR_TIMED_OUT/, "The address couldn't be reached."],
  [/ERR_CERT_|ERR_SSL_/, "The connection couldn't be trusted (certificate)."],
  [/ERR_INVALID_URL|ERR_UNKNOWN_URL_SCHEME/, "This is not a web address."],
];

/**
 * Turns whatever a request threw into a failure with a plain reason. It is a stop on request only when
 * the caller's own signal stopped it: any other stop is a failure.
 */
function toPlainFailure(error: unknown, url: string, signal: AbortSignal | undefined): Error {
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
function describeHost(url: string): string {
  return URL.canParse(url) ? new URL(url).host : "The address";
}

function escapeForPattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
