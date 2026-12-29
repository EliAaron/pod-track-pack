import { createHash } from "node:crypto";
import { PlainFailure } from "../failures/plain-failure";
import type { OpenedFile } from "../files/opened-file";
import { uploadToWeb } from "../network/web-uploads";
import { waitOutBreaks } from "./connection-breaks";
import { DRIVE_ITEM_FIELDS, driveItemSchema, type DriveItem } from "./drive-item";
import { readGoogleAnswer } from "./google-answers";
import {
  GoogleOutOfReach,
  GoogleRefusal,
  isPassingFailure,
  readGoogleRefusal,
  toGoogleFailure,
} from "./google-failures";
import type { GoogleRequests } from "./google-requests";
import { Patience } from "./patience";

/**
 * How much of a file is sent at a time, and held in memory for that: Google takes multiples of 256 KB, and
 * larger parts go faster.
 */
const PART_BYTES = 8 * 1024 * 1024;

/** How long a part may take: enough for a line that carries 30 KB a second. */
const PART_TIMEOUT_MILLISECONDS = 5 * 60 * 1000;

/** The status of an upload that Google doesn't have all of yet. */
const UNFINISHED_STATUS = 308;

/** What Google says it has of an unfinished upload: from its first byte to the named one. */
const ARRIVED_RANGE_PATTERN = /^bytes=0-(\d+)$/;

/** A file to upload to Google Drive. */
export interface DriveFileUpload {
  name: string;
  /** The type of its content, e.g. "audio/mpeg". */
  contentType: string;
  source: OpenedFile;
  /** What is written beside it, by name; null takes away what is there of that name. */
  properties: Record<string, string | null>;
  /** The folder a new file goes into, or the file that gets this content in place of its own. */
  target: { folderId: string } | { replacedFileId: string };
  /** Told a few times a second how much of it was sent. */
  onSentBytes: (sentBytes: number) => void;
  /** Ends the upload early: it then fails, and leaves no new file. */
  stopSignal?: AbortSignal;
}

/** A file as it is in Google Drive once it was uploaded. */
export interface UploadedDriveFile {
  item: DriveItem;
  /** The MD5 checksum of what was sent, in hexadecimal digits: what arrived is right when it has the same. */
  sentMd5: string;
}

/** How far an upload is, as Google says. */
interface UploadState {
  /** How much of the file Google has, from its first byte on. */
  arrivedBytes: number;
  /** The file as it is in Google Drive; null until all of it is there. */
  file: DriveItem | null;
}

/** A part of a file on its way. */
interface FilePart {
  content: Buffer;
  /** Where in the file it begins. */
  firstByte: number;
}

/**
 * Uploads a file to Google Drive, part by part: one that is cut off goes on from what Google has of it. An
 * upload that fails leaves no new file, and a file that was to be replaced as it was.
 *
 * @param uploadAddress The address of Google Drive's interface for uploads.
 */
export async function uploadToDrive(
  file: DriveFileUpload,
  requests: GoogleRequests,
  uploadAddress: string,
): Promise<UploadedDriveFile> {
  // Begun twice, Google forgets the one that nothing is sent to
  const { stopSignal } = file;
  const partsAddress = await waitOutBreaks(
    () => beginUpload(file, requests, uploadAddress),
    stopSignal,
  );
  const upload = new RunningUpload(partsAddress, file);
  const md5 = createHash("md5");
  let firstByte = 0;
  let item: DriveItem | null = null;
  for await (const content of readInParts(file.source, stopSignal)) {
    md5.update(content);
    item = await upload.sendPart({ content, firstByte });
    firstByte += content.length;
  }
  if (item === null) {
    throw new PlainFailure("The file changed while it was uploaded.");
  }
  return { item, sentMd5: md5.digest("hex") };
}

/** Tells Google of the file that comes; returns the address its parts are sent to. */
async function beginUpload(
  { name, contentType, source, properties, target }: DriveFileUpload,
  requests: GoogleRequests,
  uploadAddress: string,
): Promise<string> {
  const isNewFile = "folderId" in target;
  const filesAddress = `${uploadAddress}/files`;
  const { headers } = await requests.ask(
    isNewFile ? filesAddress : `${filesAddress}/${encodeURIComponent(target.replacedFileId)}`,
    {
      method: isNewFile ? "POST" : "PATCH",
      parameters: { uploadType: "resumable", fields: DRIVE_ITEM_FIELDS },
      headers: {
        "x-upload-content-type": contentType,
        "x-upload-content-length": `${source.sizeBytes}`,
      },
      data: {
        name,
        modifiedTime: new Date(source.modifiedAtMilliseconds).toISOString(),
        properties,
        ...(isNewFile ? { parents: [target.folderId] } : {}),
      },
    },
  );
  const partsAddress = headers.get("location");
  if (partsAddress === null) {
    throw new PlainFailure("Google Drive didn't say where the file goes.");
  }
  return partsAddress;
}

/** Reads a file in parts of the size they are sent in; an empty file in one empty part. */
async function* readInParts(file: OpenedFile, stopSignal?: AbortSignal): AsyncGenerator<Buffer> {
  let chunks: Buffer[] = [];
  let gatheredBytes = 0;
  for await (const chunk of file.read(stopSignal)) {
    let rest = chunk;
    while (gatheredBytes + rest.length >= PART_BYTES) {
      const missingBytes = PART_BYTES - gatheredBytes;
      yield Buffer.concat([...chunks, rest.subarray(0, missingBytes)]);
      rest = rest.subarray(missingBytes);
      chunks = [];
      gatheredBytes = 0;
    }
    chunks.push(rest);
    gatheredBytes += rest.length;
  }
  if (gatheredBytes > 0 || file.sizeBytes === 0) {
    yield Buffer.concat(chunks);
  }
}

/** An upload that is under way: sends its parts, and finds out what arrived of them. */
class RunningUpload {
  private readonly totalBytes: number;
  private readonly onSentBytes: (sentBytes: number) => void;
  private readonly stopSignal: AbortSignal | undefined;

  /** @param partsAddress The address the file's parts are sent to. */
  constructor(
    private readonly partsAddress: string,
    { source, onSentBytes, stopSignal }: DriveFileUpload,
  ) {
    this.totalBytes = source.sizeBytes;
    this.onSentBytes = onSentBytes;
    this.stopSignal = stopSignal;
  }

  /**
   * Sends a part until Google has all of it, also after it was cut off. Returns the file once it is whole,
   * with its last part; null before.
   */
  async sendPart(part: FilePart): Promise<DriveItem | null> {
    const patience = new Patience(this.stopSignal);
    // Null while it isn't known how much arrived
    let state: UploadState | null = { arrivedBytes: part.firstByte, file: null };
    for (;;) {
      this.stopSignal?.throwIfAborted();
      try {
        state ??= await this.askState();
        if (this.isArrived(part, state)) {
          return state.file;
        }
        const { arrivedBytes } = state;
        state = await this.sendRest(part, arrivedBytes);
        if (state.arrivedBytes > arrivedBytes) {
          patience.noteProgress();
        }
      } catch (error) {
        if (!isPassingFailure(error)) {
          throw error;
        }
        await patience.waitBeforeNextTry(error);
        state = null;
      }
    }
  }

  /** Returns true when Google has all of a part; with the last one, when it has made the file. */
  private isArrived({ content, firstByte }: FilePart, state: UploadState): boolean {
    const endByte = firstByte + content.length;
    return endByte === this.totalBytes ? state.file !== null : state.arrivedBytes >= endByte;
  }

  /** Sends what Google doesn't have of a part. */
  private async sendRest(
    { content, firstByte }: FilePart,
    arrivedBytes: number,
  ): Promise<UploadState> {
    const endByte = firstByte + content.length;
    if (arrivedBytes < firstByte || endByte > this.totalBytes) {
      throw new PlainFailure("The upload doesn't match the file any more.");
    }
    const isEmptyFile = this.totalBytes === 0;
    if (arrivedBytes === endByte && !isEmptyFile) {
      throw new GoogleOutOfReach("Google Drive doesn't finish the upload.");
    }
    const state = await this.send(content.subarray(arrivedBytes - firstByte), {
      contentRange: isEmptyFile ? null : `bytes ${arrivedBytes}-${endByte - 1}/${this.totalBytes}`,
      onSentBytes: (sentBytes) => this.onSentBytes(arrivedBytes + sentBytes),
    }).catch((error: unknown) => this.askAfterRefusal(error, arrivedBytes));
    if (state.file === null && state.arrivedBytes <= arrivedBytes) {
      throw new GoogleOutOfReach("Google Drive takes no more of the file.");
    }
    return state;
  }

  /**
   * Asks how much arrived once a part was refused. Chromium sends one that was cut off again by itself, from
   * its beginning, and Google may refuse that as it has some of it already: the upload then goes on from
   * there. Throws the refusal when it was about something else.
   */
  private async askAfterRefusal(
    refusal: unknown,
    arrivedBytesBefore: number,
  ): Promise<UploadState> {
    if (!(refusal instanceof GoogleRefusal) || refusal.isPassing) {
      throw refusal;
    }
    const state = await this.askState();
    // With all of it there, and still no file, it is the file that is refused (e.g. for want of room)
    const isFurther =
      state.arrivedBytes > arrivedBytesBefore && state.arrivedBytes < this.totalBytes;
    if (state.file === null && !isFurther) {
      throw refusal;
    }
    return state;
  }

  /** Asks how much of the file arrived. */
  private askState(): Promise<UploadState> {
    return this.send(Buffer.alloc(0), {
      contentRange: `bytes */${this.totalBytes}`,
      onSentBytes: () => undefined,
    });
  }

  /** Sends content that belongs at a place of the file; returns how far the upload is then. */
  private async send(
    content: Buffer,
    {
      contentRange,
      onSentBytes,
    }: { contentRange: string | null; onSentBytes: (sentBytes: number) => void },
  ): Promise<UploadState> {
    const { status, getHeader, text } = await uploadToWeb(this.partsAddress, {
      method: "PUT",
      headers: contentRange === null ? {} : { "content-range": contentRange },
      content,
      timeoutMilliseconds: PART_TIMEOUT_MILLISECONDS,
      onSentBytes,
      stopSignal: this.stopSignal,
    }).catch((error: unknown) => {
      throw toGoogleFailure(error);
    });
    if (status === UNFINISHED_STATUS) {
      const lastByte = ARRIVED_RANGE_PATTERN.exec(getHeader("range") ?? "")?.[1];
      return { arrivedBytes: lastByte === undefined ? 0 : Number(lastByte) + 1, file: null };
    }
    if (status >= 400) {
      throw readGoogleRefusal(status, text);
    }
    return { arrivedBytes: this.totalBytes, file: readGoogleAnswer(driveItemSchema, text) };
  }
}
