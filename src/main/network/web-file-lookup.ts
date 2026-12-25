import { once } from "node:events";
import { addAbortSignal, type Readable } from "node:stream";
import { net, type ClientRequest, type IncomingMessage } from "electron";
import { PlainFailure } from "../failures/plain-failure";
import { isTextType, readMediaType } from "./media-type";
import { isNetworkFilterBlockPage, NETWORK_FILTER_BLOCK_REASON } from "./network-filter-block";
import { createStatusFailure, describeHost, readStatedLength, toPlainFailure } from "./web-answers";
import { FILE_REQUEST_HEADERS } from "./web-file-downloads";

/** How long an address may take to say what it gives. */
const LOOKUP_TIMEOUT_MILLISECONDS = 30_000;

/** How much of a text is read to see what it is. */
const TEXT_START_BYTES = 8192;

/** The answer statuses of an address that doesn't give its file to everyone. */
const REFUSED_STATUSES: readonly number[] = [401, 403];

/** What an address gives, as its server says before it sends it. */
interface WebFileFacts {
  /** The address that gives it, after redirects. */
  url: string;
  contentType: string | null;
  contentDisposition: string | null;
  /** Null where the server doesn't say. */
  sizeBytes: number | null;
  /** The beginning of a text; empty for anything else. */
  textStart: string;
}

/**
 * Finds what an address gives without downloading it: it is asked for as a download would, and given up once
 * its server has said what it is. Fails plainly where the address answers with an error.
 *
 * It is asked through `net.request`: unlike `net.fetch`, that tells the address after redirects, and reads
 * a name in the headers right where it isn't in English.
 */
export async function lookUpWebFile(url: string, signal: AbortSignal): Promise<WebFileFacts> {
  const timeLimit = AbortSignal.timeout(LOOKUP_TIMEOUT_MILLISECONDS);
  const request = net.request({ url, headers: FILE_REQUEST_HEADERS, redirect: "follow" });
  // An error after the answer came is of no interest: the request is given up then
  request.on("error", () => undefined);
  try {
    return await readFacts(request, url, AbortSignal.any([signal, timeLimit]));
  } catch (error) {
    throw timeLimit.aborted && !signal.aborted
      ? new PlainFailure(`${describeHost(url)} didn't answer.`, { cause: error })
      : toPlainFailure(error, url, signal);
  } finally {
    request.abort();
  }
}

/** Sends the request and reads what its answer says of itself. */
async function readFacts(
  request: ClientRequest,
  requestedUrl: string,
  signal: AbortSignal,
): Promise<WebFileFacts> {
  let url = requestedUrl;
  request.on("redirect", (_status, _method, redirectUrl) => {
    url = redirectUrl;
  });
  const response = await receiveAnswer(request, signal);
  const contentType = readHeader(response, "content-type");
  const textStart = isTextType(readMediaType(contentType))
    ? await readTextStart(response, signal)
    : "";
  if (isNetworkFilterBlockPage(textStart)) {
    throw new PlainFailure(NETWORK_FILTER_BLOCK_REASON);
  }
  requireFileStatus(response.statusCode, url);
  return {
    url,
    contentType,
    contentDisposition: readHeader(response, "content-disposition"),
    sizeBytes: readStatedLength(readHeader(response, "content-length")),
    textStart,
  };
}

/** Sends a request and returns its answer once its headers arrive. */
async function receiveAnswer(
  request: ClientRequest,
  signal: AbortSignal,
): Promise<IncomingMessage> {
  const answer = once(request, "response", { signal });
  request.end();
  const [response] = (await answer) as [IncomingMessage];
  return response;
}

function readHeader(response: IncomingMessage, name: string): string | null {
  const value = response.headers[name];
  return (Array.isArray(value) ? value[0] : value) ?? null;
}

/** Reads the first part of an answer's content as text. */
async function readTextStart(response: IncomingMessage, signal: AbortSignal): Promise<string> {
  // Cast: Electron's types leave out that an answer is a stream
  const content = addAbortSignal(signal, response as unknown as Readable);
  const chunks: Buffer[] = [];
  let receivedBytes = 0;
  for await (const chunk of content as AsyncIterable<Buffer>) {
    chunks.push(chunk);
    receivedBytes += chunk.length;
    if (receivedBytes >= TEXT_START_BYTES) {
      break;
    }
  }
  return new TextDecoder().decode(Buffer.concat(chunks).subarray(0, TEXT_START_BYTES));
}

/** Fails plainly where an address answered with an error instead of what it gives. */
function requireFileStatus(status: number, url: string): void {
  if (REFUSED_STATUSES.includes(status)) {
    throw new PlainFailure(
      `${describeHost(url)} refused access (${status}). Files that need a sign-in can't be downloaded.`,
    );
  }
  if (status < 200 || status >= 300) {
    throw createStatusFailure(status, url);
  }
}
