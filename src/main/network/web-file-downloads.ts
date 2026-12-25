import { createWriteStream } from "node:fs";
import { parse } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { PlainFailure } from "../failures/plain-failure";
import { isNetworkFilterBlockPage, NETWORK_FILTER_BLOCK_REASON } from "./network-filter-block";
import {
  DifferentFileError,
  keepArrivalRecord,
  readArrivedPart,
  removeArrivedPart,
  skipKnownBytes,
  type ArrivedPart,
} from "./arrived-part";
import { isRestOfFile } from "./content-range";
import {
  createStallWatch,
  readStatedLength,
  requestAddress,
  requireAcceptedStatus,
  toPlainFailure,
  type StallWatch,
  type WebRequestOptions,
} from "./web-answers";
import { isWebPageAnswer } from "./web-page-answer";

/**
 * What a file is asked for with: as it is, not packed for the way, so its stated size is its own and a part
 * of it can be asked for.
 */
export const FILE_REQUEST_HEADERS: Readonly<Record<string, string>> = {
  "accept-encoding": "identity",
};

/** How much of a page that came instead of a file is read to see what it says. */
const PAGE_SAMPLE_BYTES = 8192;

/** The answer status of a part of a file, as asked for. */
const PARTIAL_CONTENT_STATUS = 206;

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

/** Options of a download that carries on. */
interface ResumableDownloadOptions extends WebDownloadOptions {
  /**
   * Called once the file is as it will be read: what an earlier download left of it was found good, or
   * removed. From then on the file only grows until the download is complete.
   */
  onWriting?: () => void;
}

/**
 * Downloads an address into a file (replacing it). Fails plainly when the address answers with an error
 * or with a web page instead of a file, and when nothing arrives for a long while.
 */
export function downloadWebFile(
  url: string,
  filePath: string,
  options: WebDownloadOptions = {},
): Promise<WebDownloadResult> {
  return withStallWatch(url, options.signal, async (stallWatch) => {
    const response = await requestFile(url, { ...options, signal: stallWatch.signal });
    const totalBytes = readStatedLength(response.headers.get("content-length"));
    const sizeBytes = await writeAnswer(readContent(response), {
      filePath,
      stallWatch,
      startBytes: 0,
      totalBytes,
      onProgress: options.onProgress,
    });
    return {
      contentType: response.headers.get("content-type"),
      sizeBytes,
      url: response.url || url,
    };
  });
}

/**
 * Downloads an address into a file as `downloadWebFile` does, but carries on from what an earlier,
 * interrupted download of it left there. The rest is asked for from a little before the end of what is
 * there, and added only where it begins with the same bytes: a host may give another file by now (e.g.
 * with other advertisements in it). Where that, or the host, doesn't allow it, the file starts over. Keeps
 * a small record beside the file, by which the next download can carry on from this one.
 */
export function downloadWebFileResumably(
  url: string,
  filePath: string,
  options: ResumableDownloadOptions = {},
): Promise<WebDownloadResult> {
  return withStallWatch(url, options.signal, async (stallWatch) => {
    const arrivedPart = await readArrivedPart(filePath, url);
    if (arrivedPart !== null) {
      const result = await tryCarryingOn(arrivedPart, filePath, options, stallWatch);
      if (result !== null) {
        return result;
      }
    }
    return startOver(url, filePath, options, stallWatch);
  });
}

/** Adds the rest of a file to what is there of it; null where that can't be done. */
async function tryCarryingOn(
  arrivedPart: ArrivedPart,
  filePath: string,
  options: ResumableDownloadOptions,
  stallWatch: StallWatch,
): Promise<WebDownloadResult | null> {
  const { sizeBytes: startBytes, lastBytes, record } = arrivedPart;
  const { totalBytes, contentType, fileUrl } = record;
  const result: WebDownloadResult = { contentType, sizeBytes: totalBytes, url: fileUrl };
  if (startBytes === totalBytes) {
    options.onWriting?.();
    options.onProgress?.({ receivedBytes: totalBytes, totalBytes });
    return result;
  }
  const firstByte = startBytes - lastBytes.length;
  try {
    const response = await requestAddress(fileUrl, {
      headers: { ...FILE_REQUEST_HEADERS, ...options.headers, range: `bytes=${firstByte}-` },
      signal: stallWatch.signal,
    });
    if (
      response.status !== PARTIAL_CONTENT_STATUS ||
      !isRestOfFile(response.headers.get("content-range"), firstByte, totalBytes)
    ) {
      await response.body?.cancel();
      return null;
    }
    const rest = skipKnownBytes(readContent(response), lastBytes, () => options.onWriting?.());
    await writeAnswer(rest, {
      filePath,
      stallWatch,
      startBytes,
      totalBytes,
      onProgress: options.onProgress,
    });
    return result;
  } catch (error) {
    if (error instanceof DifferentFileError) {
      return null;
    }
    throw error;
  }
}

/** Downloads a file from its beginning, with a record by which it can be carried on. */
async function startOver(
  url: string,
  filePath: string,
  options: ResumableDownloadOptions,
  stallWatch: StallWatch,
): Promise<WebDownloadResult> {
  await removeArrivedPart(filePath);
  const response = await requestFile(url, { ...options, signal: stallWatch.signal });
  const totalBytes = readStatedLength(response.headers.get("content-length"));
  const contentType = response.headers.get("content-type");
  const fileUrl = response.url || url;
  if (totalBytes !== null) {
    await keepArrivalRecord(filePath, { requestedUrl: url, fileUrl, contentType, totalBytes });
  }
  options.onWriting?.();
  const sizeBytes = await writeAnswer(readContent(response), {
    filePath,
    stallWatch,
    startBytes: 0,
    totalBytes,
    onProgress: options.onProgress,
  });
  return { contentType, sizeBytes, url: fileUrl };
}

/** Runs a download under a stall watch; whatever it throws comes out as a plain failure. */
async function withStallWatch(
  url: string,
  signal: AbortSignal | undefined,
  download: (stallWatch: StallWatch) => Promise<WebDownloadResult>,
): Promise<WebDownloadResult> {
  const stallWatch = createStallWatch(signal);
  try {
    return await download(stallWatch);
  } catch (error) {
    throw stallWatch.hasStalled
      ? new PlainFailure("The download stopped arriving.", { cause: error })
      : toPlainFailure(error, url, signal);
  } finally {
    stallWatch.stop();
  }
}

/** Requests a file; fails plainly when an error or a web page comes instead. */
async function requestFile(url: string, options: WebRequestOptions): Promise<Response> {
  const response = await requestAddress(url, {
    ...options,
    headers: { ...FILE_REQUEST_HEADERS, ...options.headers },
  });
  requireAcceptedStatus(response, url, {});
  const isWebPage = isWebPageAnswer({
    contentType: response.headers.get("content-type"),
    contentDisposition: response.headers.get("content-disposition"),
  });
  if (isWebPage) {
    throw await describePageInsteadOfFile(response);
  }
  return response;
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

function readContent(response: Response): Readable {
  if (!response.body) {
    throw new PlainFailure("The address gave an empty answer.");
  }
  return Readable.fromWeb(response.body);
}

/** Where an answer's content goes, and who follows it. */
interface AnswerWriting {
  filePath: string;
  stallWatch: StallWatch;
  /** How much of the file is there already: the content is added to it; 0 replaces the file. */
  startBytes: number;
  totalBytes: number | null;
  onProgress: WebDownloadOptions["onProgress"];
}

/**
 * Writes an answer's content to a file, reporting how far it is; returns the file's size then. Fails plainly
 * when the file's drive is full.
 */
async function writeAnswer(
  content: Readable | AsyncIterable<Buffer>,
  writing: AnswerWriting,
): Promise<number> {
  const { filePath, startBytes, totalBytes } = writing;
  let receivedBytes = startBytes;
  const progressCounter = new Transform({
    transform(chunk: Buffer, _encoding, passOn) {
      receivedBytes += chunk.length;
      writing.stallWatch.noteProgress();
      writing.onProgress?.({ receivedBytes, totalBytes });
      passOn(null, chunk);
    },
  });
  const file = createWriteStream(filePath, { flags: startBytes === 0 ? "w" : "a" });
  try {
    await pipeline(content, progressCounter, file);
  } catch (error) {
    throw (error as NodeJS.ErrnoException).code === "ENOSPC"
      ? new PlainFailure(`Drive ${parse(filePath).root} is full.`, { cause: error })
      : error;
  }
  return receivedBytes;
}
