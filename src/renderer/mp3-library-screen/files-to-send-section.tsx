import { ClockArrowUp, Send, Trash2 } from "lucide-react";
import { DeleteFilesDialog } from "@/components/delete-files-dialog";
import { SelectionBarButton } from "@/components/selection-bar";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { SendToMp3LibraryButton } from "@/mp3-library/send-to-mp3-library-button";
import { setFilesSentAutomatically } from "@/platform/mp3-library";
import { FileListSection, type SectionHeight } from "./file-list-section";
import type { ListedFile } from "./listed-file";
import { leaveOutDownloads } from "./listed-files";
import { SendAutomaticallySwitch } from "./send-automatically-switch";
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
 * all the waiting files now; the ticked files have their own buttons in a bar (see `TickedFilesActions`),
 * and every file its own on its row.
 */
export function FilesToSendSection({ files, height }: FilesToSendSectionProps) {
  return (
    <>
      <FileListSection
        sectionId="toSend"
        title="To send"
        icon={Send}
        files={files}
        height={height}
        actions={
          <>
            <SendAutomaticallySwitch />
            <SendToMp3LibraryButton label="Send all" size="sm" />
          </>
        }
        selectionActions={<TickedFilesActions files={files} />}
      />
      <DeleteFilesDialog
        files={files.deletion.askedEntries}
        consequence="Moved to the Recycle Bin without being sent."
        onClose={files.deletion.close}
        onConfirm={files.deletion.confirm}
      />
    </>
  );
}

/**
 * The buttons for the ticked files to send: Send (the downloaded ones, now), the `Send automatically`
 * switch (lit while it is on for all of them; a click switches it on for all, or off when it is), and
 * Delete (the downloaded ones).
 */
function TickedFilesActions({ files }: Pick<FilesToSendSectionProps, "files">) {
  const { tickedFiles } = files.ticks;
  const downloadedFiles = leaveOutDownloads(tickedFiles);
  const areAllSentAutomatically = useAreAllSentAutomatically(tickedFiles);
  const toggleSentAutomatically = () => {
    setFilesSentAutomatically(nameFilesToSend(tickedFiles), !areAllSentAutomatically).catch(
      (error: unknown) => console.error("Could not change Send automatically.", error),
    );
  };
  return (
    <>
      <SendToMp3LibraryButton
        label="Send"
        relativePaths={downloadedFiles.map((file) => file.relativePath)}
        size="sm"
        variant="ghost"
      />
      <SelectionBarButton
        label="Send automatically"
        isPressed={areAllSentAutomatically}
        onClick={toggleSentAutomatically}
      >
        <ClockArrowUp />
      </SelectionBarButton>
      <SelectionBarButton
        label="Delete"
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
