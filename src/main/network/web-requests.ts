import { app } from "electron";
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { PlainFailure } from "../failures/plain-failure";
import { isNetworkFilterBlockPage, NETWORK_FILTER_BLOCK_REASON } from "./network-filter-block";
import {
  createStallWatch,
  describeHost,
  requestAddress,
  requireAcceptedStatus,
  toPlainFailure,
  type StallWatch,
  type WebRequestOptions,
} from "./web-answers";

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

function escapeForPattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
