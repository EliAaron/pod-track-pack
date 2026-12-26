import { useCallback } from "react";
import { ClockArrowUp, Send, Trash2 } from "lucide-react";
import { SelectionBarButton } from "@/components/selection-bar";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { SendToMp3LibraryButton } from "@/mp3-library/send-to-mp3-library-button";
import { FileListSection, type SectionHeight } from "@/mp3-library-lists/file-list-section";
import type { FileRowState } from "@/mp3-library-lists/file-row-state";
import { useHasRoomForButtonWords } from "@/mp3-library-lists/list-width";
import type { ListedFile } from "@/mp3-library-lists/listed-file";
import { leaveOutDownloads } from "@/mp3-library-lists/listed-files";
import { setFilesSentAutomatically } from "@/platform/mp3-library";
import { DeleteWaitingFilesDialog } from "./delete-waiting-files-dialog";
import { SendAutomaticallySwitch } from "./send-automatically-switch";
import { MemoizedToSendFileRow } from "./to-send-file-row";
import { isFileSentWhenReady, nameFilesToSend } from "./to-send-list";
import type { FilesToSend } from "./use-files-to-send";

/** Props of `FilesToSendSection`. */
interface FilesToSendSectionProps {
  files: FilesToSend;
  height: SectionHeight;
}

/**
 * The files to send to the MP3 library: the ones that wait, and among them the downloads whose files are
 * still to come. The heading has a switch that has every file sent by itself, and the button that sends
 * all the waiting files now; while files are ticked, their own buttons stand there instead (see
 * `TickedFilesActions`). Every file has its own on its row.
 */
export function FilesToSendSection({ files, height }: FilesToSendSectionProps) {
  const { askToDelete, isDeletionBlocked } = files;
  const renderFileRow = useCallback(
    (row: FileRowState) => (
      <MemoizedToSendFileRow
        {...row}
        askToDelete={askToDelete}
        isDeletionBlocked={isDeletionBlocked}
      />
    ),
    [askToDelete, isDeletionBlocked],
  );
  return (
    <>
      <FileListSection
        title="To send"
        icon={Send}
        files={files}
        isToSend
        height={height}
        actions={
          <>
            <SendAutomaticallySwitch />
            <SendToMp3LibraryButton label="Send all" size="sm" />
          </>
        }
        selectionActions={<TickedFilesActions files={files} />}
        renderFileRow={renderFileRow}
      />
      <DeleteWaitingFilesDialog deletion={files.deletion} />
    </>
  );
}

/**
 * The buttons for the ticked files to send: Send (the downloaded ones, now), the `Send automatically`
 * switch (lit while it is on for all of them; a click switches it on for all, or off when it is), and
 * Delete (the downloaded ones). Without room for their words they are icons alone.
 */
function TickedFilesActions({ files }: Pick<FilesToSendSectionProps, "files">) {
  const libraryId = useMp3LibraryId();
  const { tickedFiles } = files.ticks;
  const downloadedFiles = leaveOutDownloads(tickedFiles);
  const areAllSentAutomatically = useAreAllSentAutomatically(tickedFiles);
  const showsLabels = useHasRoomForButtonWords();
  const toggleSentAutomatically = () => {
    setFilesSentAutomatically(
      libraryId,
      nameFilesToSend(tickedFiles),
      !areAllSentAutomatically,
    ).catch((error: unknown) => console.error("Could not change Send automatically.", error));
  };
  return (
    <>
      <SendToMp3LibraryButton
        label="Send"
        showsLabel={showsLabels}
        relativePaths={downloadedFiles.map((file) => file.relativePath)}
        size="sm"
        variant="ghost"
      />
      <SelectionBarButton
        label="Send automatically"
        showsLabel={showsLabels}
        isPressed={areAllSentAutomatically}
        onClick={toggleSentAutomatically}
      >
        <ClockArrowUp />
      </SelectionBarButton>
      <SelectionBarButton
        label="Delete"
        showsLabel={showsLabels}
        isDisabled={downloadedFiles.length === 0 || files.isDeletionBlocked}
        onClick={() => files.askToDelete(tickedFiles)}
      >
        <Trash2 />
      </SelectionBarButton>
    </>
  );
}

/** Returns true when every one of the given files to send is sent automatically (and there is one). */
function useAreAllSentAutomatically(files: readonly ListedFile[]): boolean {
  const marks = useMp3LibraryStatus((status) => status.sendWhenReady);
  return files.length > 0 && files.every((file) => isFileSentWhenReady(marks, file));
}
