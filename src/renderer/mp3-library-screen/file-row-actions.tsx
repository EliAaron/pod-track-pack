import { ArrowDownToLine, ClockArrowUp, Send, Trash2 } from "lucide-react";
import { isDownloadUnfinished } from "@shared/downloads/download";
import { IconButton } from "@/components/icon-button";
import { CancelDownloadButton } from "@/downloads/download-control-buttons";
import { canSendToMp3Library } from "@/mp3-library/can-send-to-mp3-library";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { sendFilesToMp3Library, setFilesSentAutomatically } from "@/platform/mp3-library";
import type { ListedFile } from "./listed-file";
import { isFileSentWhenReady, nameFilesToSend } from "./to-send-list";

/** Props of `FileRowActions`. */
interface FileRowActionsProps {
  file: ListedFile;
  /** True for a file of the To send list; false for one in the MP3 library. */
  isToSend: boolean;
  /** True while the file can't be deleted (e.g. another deletion runs). */
  isDeletionBlocked: boolean;
  /** Called to delete the file; the user is asked first. */
  onDelete: () => void;
}

/**
 * The buttons of one file's row. A file to send has three: Send (now), the `Send automatically` switch
 * (lit while on: the file is sent by itself once it is downloaded and the MP3 library is connected), and
 * Delete. A download still coming has a download sign where Send is, and Cancel where Delete is. A file
 * in the MP3 library has Delete alone.
 */
export function FileRowActions({
  file,
  isToSend,
  isDeletionBlocked,
  onDelete,
}: FileRowActionsProps) {
  const { download } = file;
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      {isToSend && (download ? <DownloadSign /> : <SendFileButton file={file} />)}
      {isToSend && <SendAutomaticallyButton file={file} />}
      {download === undefined ? (
        <IconButton label="Delete" size="small" isDisabled={isDeletionBlocked} onClick={onDelete}>
          <Trash2 />
        </IconButton>
      ) : isDownloadUnfinished(download) ? (
        <CancelDownloadButton download={download} size="small" />
      ) : (
        <span className="size-6" />
      )}
    </span>
  );
}

/** The quiet sign of a file that is still downloaded, where a downloaded file has its Send button. */
function DownloadSign() {
  return (
    <span className="flex size-6 items-center justify-center text-muted-foreground">
      <ArrowDownToLine aria-hidden className="size-3.5" />
    </span>
  );
}

/** Sends one waiting file to the MP3 library now; off while that can't be done. */
function SendFileButton({ file }: Pick<FileRowActionsProps, "file">) {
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
export function SentAutomaticallySign({ file }: Pick<FileRowActionsProps, "file">) {
  const isOn = useMp3LibraryStatus((status) => isFileSentWhenReady(status.sendWhenReady, file));
  return isOn ? (
    <ClockArrowUp
      aria-label="Send automatically"
      className="size-3.5 animate-in text-sky-300 duration-standard fade-in"
    />
  ) : null;
}

/** The `Send automatically` switch of one file to send, lit while it is on. */
function SendAutomaticallyButton({ file }: Pick<FileRowActionsProps, "file">) {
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
