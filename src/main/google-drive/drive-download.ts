import { Readable } from "node:stream";
import { PlainFailure } from "../failures/plain-failure";
import { isRestOfFile } from "../network/content-range";
import {
  isNetworkFilterBlockPage,
  NETWORK_FILTER_BLOCK_REASON,
} from "../network/network-filter-block";
import { createStallWatch } from "../network/web-answers";
import { isWebPageAnswer } from "../network/web-page-answer";
import type { DriveItem } from "./drive-item";
import { GoogleOutOfReach, isPassingFailure, toGoogleFailure } from "./google-failures";
import type { GoogleRequests } from "./google-requests";
import { Patience } from "./patience";

/** The status of an answer that brings a part of a file. */
const PARTIAL_CONTENT_STATUS = 206;

/**
 * Reads the content of a file in Google Drive, from its first byte to its last. A download that is cut off
 * goes on from where it was; it fails plainly when it can't for about a minute.
 *
 * @param driveAddress The address of Google Drive's interface.
 * @param stopSignal Ends the reading early: it then fails.
 */
export async function* readDriveFile(
  file: Pick<DriveItem, "id" | "sizeBytes">,
  requests: GoogleRequests,
  driveAddress: string,
  stopSignal?: AbortSignal,
): AsyncGenerator<Buffer> {
  const url = `${driveAddress}/files/${encodeURIComponent(file.id)}?alt=media`;
  const patience = new Patience(stopSignal);
  let readBytes = 0;
  while (readBytes < file.sizeBytes) {
    stopSignal?.throwIfAborted();
    const stallWatch = createStallWatch(stopSignal);
    try {
      const range = { firstByte: readBytes, totalBytes: file.sizeBytes };
      const content = await openContent(url, range, requests, stallWatch.signal);
      for await (const chunk of content as AsyncIterable<Buffer>) {
        stallWatch.noteProgress();
        patience.noteProgress();
        readBytes += chunk.length;
        yield chunk;
      }
      if (readBytes < file.sizeBytes) {
        throw new GoogleOutOfReach("Google Drive stopped sending the file.");
      }
    } catch (error) {
      // What a cut-off content fails with is no plain failure yet
      const failure = error instanceof PlainFailure ? error : toGoogleFailure(error);
      if (!isPassingFailure(failure)) {
        throw failure;
      }
      await patience.waitBeforeNextTry(failure);
    } finally {
      stallWatch.stop();
    }
  }
}

/** Asks for a file's content from a byte on; fails plainly when something else comes. */
async function openContent(
  url: string,
  { firstByte, totalBytes }: { firstByte: number; totalBytes: number },
  requests: GoogleRequests,
  signal: AbortSignal,
): Promise<Readable> {
  const isBeginning = firstByte === 0;
  const response = await requests.open(
    url,
    isBeginning ? {} : { range: `bytes=${firstByte}-` },
    signal,
  );
  const contentType = response.headers.get("content-type");
  if (isWebPageAnswer({ contentType, contentDisposition: null })) {
    const isBlocked = isNetworkFilterBlockPage(await response.text());
    throw new PlainFailure(
      isBlocked ? NETWORK_FILTER_BLOCK_REASON : "Google Drive gave a web page instead of the file.",
    );
  }
  const isWanted =
    isBeginning ||
    (response.status === PARTIAL_CONTENT_STATUS &&
      isRestOfFile(response.headers.get("content-range"), firstByte, totalBytes));
  if (response.body === null || !isWanted) {
    throw new PlainFailure("Google Drive gave something else than the rest of the file.");
  }
  return Readable.fromWeb(response.body);
}
