import { useState, type ComponentProps } from "react";
import type { FileTransferRequest } from "@shared/mp3-library-sync/mp3-library-sync-ipc";
import { formatSize } from "@/format/formats";
import { sumSizes } from "@/format/sum-sizes";
import { useLastPresent } from "@/hooks/use-last-present";
import type { NotEnoughRoomDialog } from "@/mp3-library/not-enough-room-dialog";
import type { ListedFiles } from "@/mp3-library-lists/listed-files";
import { transferMp3LibraryFiles } from "@/platform/mp3-library-sync";
import { listTickedFilesToCopy } from "./files-to-copy";

type TransferKind = FileTransferRequest["kind"];

/** The MP3 library whose ticked files are copied or moved. */
interface TransferSource {
  libraryId: string;
  files: Pick<ListedFiles, "albums" | "ticks">;
}

/** The MP3 library that they go to. */
interface TransferTarget {
  libraryId: string;
  /** Its name, kept apart from the words around it. */
  name: string;
  /** Its free space; null while that isn't known. */
  freeBytes: number | null;
  files: Pick<ListedFiles, "albums">;
}

/** Copying or moving the ticked files of an MP3 library to another one. */
interface TickedFilesTransfer {
  /** False when the other library has all of them already. */
  hasFilesToCopy: boolean;
  /** Copies or moves them, after a question when they take more than the other library's free space. */
  start: (kind: TransferKind) => void;
  /** That question. */
  roomQuestion: ComponentProps<typeof NotEnoughRoomDialog>;
}

/** Returns the way to copy or move the ticked files of an MP3 library to another one. */
export function useTickedFilesTransfer(
  source: TransferSource,
  target: TransferTarget,
): TickedFilesTransfer {
  const [askedKind, setAskedKind] = useState<TransferKind | null>(null);
  const shownKind = useLastPresent(askedKind);
  const { tickedFiles } = source.files.ticks;
  const filesToCopy = listTickedFilesToCopy(source.files, target.files);
  const sizeBytes = sumSizes(filesToCopy);
  const freeBytes = target.freeBytes ?? Infinity;

  const transfer = (kind: TransferKind) => {
    // How it goes and what it couldn't do show in the status of both libraries
    transferMp3LibraryFiles({
      kind,
      sourceLibraryId: source.libraryId,
      targetLibraryId: target.libraryId,
      relativePaths: tickedFiles.map((file) => file.relativePath),
    }).catch((error: unknown) => console.error("Could not copy between MP3 libraries.", error));
  };
  return {
    hasFilesToCopy: filesToCopy.length > 0,
    start: (kind) => (sizeBytes > freeBytes ? setAskedKind(kind) : transfer(kind)),
    roomQuestion: {
      isOpen: askedKind !== null,
      filling: shownKind ?? "copy",
      shortage: `The files take ${formatSize(sizeBytes)}, and ${target.name} has ${formatSize(freeBytes)} free.`,
      onClose: () => setAskedKind(null),
      onConfirm: () => {
        if (askedKind) {
          transfer(askedKind);
        }
      },
    },
  };
}
