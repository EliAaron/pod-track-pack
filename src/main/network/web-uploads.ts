import { net, type ClientRequest, type IncomingMessage } from "electron";
import { PlainFailure, StoppedOnRequest } from "../failures/plain-failure";
import { isNetworkFilterBlockPage, NETWORK_FILTER_BLOCK_REASON } from "./network-filter-block";
import { describeHost, toPlainFailure } from "./web-answers";

/** How often it is looked at how much was sent. */
const PROGRESS_INTERVAL_MILLISECONDS = 250;

/** What is sent to an address, and who follows that. */
interface WebUpload {
  method: "POST" | "PUT";
  headers: Record<string, string>;
  content: Buffer;
  /** How long it may take until the answer is there: whatever is in between may pass the content on late. */
  timeoutMilliseconds: number;
  /** Told a few times a second how much was sent. */
  onSentBytes: (sentBytes: number) => void;
  /** Stops the upload (it then fails with `StoppedOnRequest`). */
  stopSignal?: AbortSignal;
}

/** What an address answered to an upload, whatever its status. */
interface WebUploadAnswer {
  status: number;
  /** Returns one of its headers, by its name in small letters; null when it has none of that name. */
  getHeader: (name: string) => string | null;
  text: string;
}

/**
 * Sends content to an address and returns its answer. Unlike `fetchWebText` it tells how much was sent so far.
 * Fails plainly when no answer comes, or it comes from the network filter.
 */
export async function uploadToWeb(url: string, upload: WebUpload): Promise<WebUploadAnswer> {
  const { stopSignal } = upload;
  if (stopSignal?.aborted) {
    throw new StoppedOnRequest();
  }
  const request = net.request({ url, method: upload.method });
  Object.entries(upload.headers).forEach(([name, value]) => request.setHeader(name, value));
  const progressTimer = setInterval(
    () => tellProgress(request, upload.onSentBytes),
    PROGRESS_INTERVAL_MILLISECONDS,
  );
  let timeLimit: ReturnType<typeof setTimeout> | undefined;
  let stopUpload: (() => void) | undefined;
  try {
    const answer = await new Promise<WebUploadAnswer>((resolve, reject) => {
      timeLimit = setTimeout(
        () => reject(new PlainFailure(`${describeHost(url)} didn't answer.`)),
        upload.timeoutMilliseconds,
      );
      stopUpload = () => reject(new StoppedOnRequest());
      stopSignal?.addEventListener("abort", stopUpload, { once: true });
      request.on("response", (response) => void readAnswer(response).then(resolve, reject));
      request.on("error", reject);
      request.end(upload.content);
    });
    if (isNetworkFilterBlockPage(answer.text)) {
      throw new PlainFailure(NETWORK_FILTER_BLOCK_REASON);
    }
    return answer;
  } catch (error) {
    request.abort();
    throw toPlainFailure(error, url, undefined);
  } finally {
    clearInterval(progressTimer);
    clearTimeout(timeLimit);
    if (stopUpload !== undefined) {
      stopSignal?.removeEventListener("abort", stopUpload);
    }
  }
}

function tellProgress(request: ClientRequest, onSentBytes: WebUpload["onSentBytes"]): void {
  const { active: isUnderWay, current: sentBytes } = request.getUploadProgress();
  // Electron says how much only while it is under way
  if (isUnderWay) {
    onSentBytes(sentBytes);
  }
}

/** Reads an answer to its end. */
function readAnswer(response: IncomingMessage): Promise<WebUploadAnswer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    response.on("data", (chunk) => chunks.push(chunk));
    response.on("error", reject);
    response.on("aborted", () => reject(new Error("net::ERR_CONNECTION_ABORTED")));
    response.on("end", () =>
      resolve({
        status: response.statusCode,
        getHeader: (name) => [response.headers[name] ?? null].flat()[0] ?? null,
        text: Buffer.concat(chunks).toString("utf-8"),
      }),
    );
  });
}
