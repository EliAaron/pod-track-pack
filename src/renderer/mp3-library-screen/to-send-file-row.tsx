import { memo } from "react";
import { ArrowDownToLine, ClockArrowUp, Send, Trash2 } from "lucide-react";
import { isDownloadUnfinished } from "@shared/downloads/download";
import { IconButton } from "@/components/icon-button";
import { CancelDownloadButton } from "@/downloads/download-control-buttons";
import { canSendToMp3Library } from "@/mp3-library/can-send-to-mp3-library";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { FileRow } from "@/mp3-library-lists/file-row";
import type { FileRowState } from "@/mp3-library-lists/file-row-state";
import type { ListedFile } from "@/mp3-library-lists/listed-file";
import { sendFilesToMp3Library, setFilesSentAutomatically } from "@/platform/mp3-library";
import { DownloadFill, DownloadToComeNote } from "./download-to-come-note";
import { FileRowButtons } from "./file-row-buttons";
import { isFileSentWhenReady, nameFilesToSend } from "./to-send-list";
import type { FilesToSend } from "./use-files-to-send";

/** Props of `ToSendFileRow`. */
interface ToSendFileRowProps
  extends FileRowState, Pick<FilesToSend, "askToDelete" | "isDeletionBlocked"> {}

/**
 * The row of one file to send, with three buttons: Send (now), the `Send automatically` switch (lit while
 * on: the file is sent by itself once it is downloaded and the MP3 library is connected), and Delete.
 *
 * A file that is still downloaded shows dimmed, by its title, and fills with grey as far as its download is,
 * with where the download stands at the place of the size; it has a download sign where Send is, and
 * Cancel where Delete is. In a narrow list, a file that is sent automatically keeps the sign of it.
 */
function ToSendFileRow({ askToDelete, isDeletionBlocked, ...row }: ToSendFileRowProps) {
  const { file } = row;
  const { download } = file;
  return (
    <FileRow
      {...row}
      otherFill={<DownloadFill download={download} />}
      buttons={
        <FileRowButtons file={file} sign={<SentAutomaticallySign file={file} />}>
          {download ? <DownloadSign /> : <SendFileButton file={file} />}
          <SendAutomaticallyButton file={file} />
          {download === undefined ? (
            <IconButton
              label="Delete"
              size="small"
              isDisabled={isDeletionBlocked}
              onClick={() => askToDelete([file])}
            >
              <Trash2 />
            </IconButton>
          ) : isDownloadUnfinished(download) ? (
            <CancelDownloadButton download={download} size="small" />
          ) : (
            <span className="size-6" />
          )}
        </FileRowButtons>
      }
      sizeNote={download && <DownloadToComeNote download={download} />}
    />
  );
}

/** `ToSendFileRow`, drawn again only when something on it changes. */
export const MemoizedToSendFileRow = memo(ToSendFileRow);

/** The quiet sign of a file that is still downloaded, where a downloaded file has its Send button. */
function DownloadSign() {
  return (
    <span className="flex size-6 items-center justify-center text-muted-foreground">
      <ArrowDownToLine aria-hidden className="size-3.5" />
    </span>
  );
}

/** Sends one waiting file to the MP3 library now; off while that can't be done. */
function SendFileButton({ file }: { file: ListedFile }) {
  const libraryId = useMp3LibraryId();
  const canSend = useMp3LibraryStatus(canSendToMp3Library);
  const send = () => {
    sendFilesToMp3Library(libraryId, [file.relativePath]).catch((error: unknown) =>
      console.error("Could not send to the MP3 library.", error),
    );
  };
  return (
    <IconButton label="Send" size="small" isDisabled={!canSend} onClick={send}>
      <Send />
    </IconButton>
  );
}

/** The sign of a file to send that is sent automatically, where its switch isn't in sight; none otherwise. */
function SentAutomaticallySign({ file }: { file: ListedFile }) {
  const isOn = useMp3LibraryStatus((status) => isFileSentWhenReady(status.sendWhenReady, file));
  return isOn ? (
    <ClockArrowUp
      aria-label="Send automatically"
      className="size-3.5 animate-in text-sky-300 duration-standard fade-in"
    />
  ) : null;
}

/** The `Send automatically` switch of one file to send, lit while it is on. */
function SendAutomaticallyButton({ file }: { file: ListedFile }) {
  const libraryId = useMp3LibraryId();
  const isOn = useMp3LibraryStatus((status) => isFileSentWhenReady(status.sendWhenReady, file));
  const toggle = () => {
    setFilesSentAutomatically(libraryId, nameFilesToSend([file]), !isOn).catch((error: unknown) =>
      console.error("Could not change Send automatically.", error),
    );
  };
  return (
    <IconButton label="Send automatically" size="small" isPressed={isOn} onClick={toggle}>
      <ClockArrowUp />
    </IconButton>
  );
}
