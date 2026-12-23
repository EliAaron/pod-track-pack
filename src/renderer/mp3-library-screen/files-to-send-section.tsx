import { Send, TriangleAlert } from "lucide-react";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { SendToMp3LibraryButton } from "@/mp3-library/send-to-mp3-library-button";
import { DeleteFilesButton } from "@/components/delete-files-button";
import { formatCount } from "@/format/formats";
import { sumSizes } from "@/format/sum-sizes";
import { FileListSection } from "./file-list-section";
import type { CollapsedAlbums } from "./use-collapsed-albums";
import type { FilesToSend } from "./use-files-to-send";

/** Props of `FilesToSendSection`. */
interface FilesToSendSectionProps {
  files: FilesToSend;
  collapsedAlbums: CollapsedAlbums;
}

/**
 * The files that wait to be sent to the MP3 library, in the order they are sent: the ticked ones, or all
 * when none is ticked, are sent by the section's button; the ticked ones can be deleted instead.
 */
export function FilesToSendSection({ files, collapsedAlbums }: FilesToSendSectionProps) {
  const { tickedFiles } = files.ticks;
  const isSending = useMp3LibraryStatus((status) => status.sending !== null);
  const freeBytes = useMp3LibraryStatus((status) => status.freeBytes);
  const filesOnSend =
    tickedFiles.length > 0 ? tickedFiles : files.albums.flatMap((album) => album.files);
  const isTooMuch = !isSending && freeBytes !== null && sumSizes(filesOnSend) > freeBytes;
  return (
    <FileListSection
      sectionId="toSend"
      title="To send"
      icon={Send}
      files={files}
      collapsedAlbums={collapsedAlbums}
      note={isTooMuch && <NotEnoughSpaceNote />}
      actions={
        <>
          <DeleteFilesButton
            files={tickedFiles}
            consequence="Moved to the Recycle Bin without being sent."
            isBlocked={files.isDeleting || isSending}
            onDelete={files.deleteTickedFiles}
          />
          <SendToMp3LibraryButton
            label={
              tickedFiles.length === 0
                ? "Send all"
                : `Send ${formatCount(tickedFiles.length, "file")}`
            }
            files={tickedFiles.length === 0 ? undefined : tickedFiles}
            size="sm"
          />
        </>
      }
    />
  );
}

/** Warns that the files don't fit in the MP3 library. */
function NotEnoughSpaceNote() {
  return (
    <span className="flex animate-in items-center gap-1.5 text-xs text-amber-300 duration-standard fade-in">
      <TriangleAlert className="size-3.5 shrink-0" />
      Not enough free space
    </span>
  );
}
