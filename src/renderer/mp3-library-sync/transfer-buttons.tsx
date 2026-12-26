import { useState } from "react";
import { ArrowLeft, ArrowRight, Copy } from "lucide-react";
import type { FileTransferRequest } from "@shared/mp3-library-sync/mp3-library-sync-ipc";
import type { OfBothLibraries } from "@shared/mp3-library-sync/sync-plan";
import { SelectionBarButton } from "@/components/selection-bar";
import { formatSize } from "@/format/formats";
import { sumSizes } from "@/format/sum-sizes";
import { useLastPresent } from "@/hooks/use-last-present";
import { NotEnoughRoomDialog } from "@/mp3-library/not-enough-room-dialog";
import { useHasRoomForButtonWords } from "@/mp3-library-lists/list-width";
import { transferMp3LibraryFiles } from "@/platform/mp3-library-sync";
import { listTickedFilesToCopy } from "./files-to-copy";
import type { SyncSide } from "./use-library-sync";

type TransferKind = FileTransferRequest["kind"];

/** Props of `TransferButtons`. */
interface TransferButtonsProps {
  /** The library whose ticked files they are for. */
  source: SyncSide;
  target: SyncSide;
  /** On which side the target's list is. */
  targetSide: keyof OfBothLibraries<unknown>;
  /** True while files can't be copied between the two (e.g. one isn't connected). */
  isBlocked: boolean;
}

/**
 * The buttons that copy a library's ticked files to the other one, or move them there, after a warning
 * when they take more than its free space. Copy is off when the other library has all of them already.
 */
export function TransferButtons({ source, target, targetSide, isBlocked }: TransferButtonsProps) {
  const [askedKind, setAskedKind] = useState<TransferKind | null>(null);
  const shownKind = useLastPresent(askedKind);
  const showsWords = useHasRoomForButtonWords();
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
  const askOrTransfer = (kind: TransferKind) =>
    sizeBytes > freeBytes ? setAskedKind(kind) : transfer(kind);

  return (
    <>
      <SelectionBarButton
        label={showsWords ? "Copy" : `Copy to ${target.name}`}
        showsLabel={showsWords}
        isDisabled={isBlocked || filesToCopy.length === 0}
        onClick={() => askOrTransfer("copy")}
      >
        <Copy />
      </SelectionBarButton>
      <SelectionBarButton
        label={showsWords ? "Move" : `Move to ${target.name}`}
        showsLabel={showsWords}
        isDisabled={isBlocked}
        onClick={() => askOrTransfer("move")}
      >
        {targetSide === "left" ? <ArrowLeft /> : <ArrowRight />}
      </SelectionBarButton>
      <NotEnoughRoomDialog
        isOpen={askedKind !== null}
        filling={shownKind ?? "copy"}
        shortage={`The files take ${formatSize(sizeBytes)}, and ${target.name} has ${formatSize(freeBytes)} free.`}
        onClose={() => setAskedKind(null)}
        onConfirm={() => {
          if (askedKind) {
            transfer(askedKind);
          }
        }}
      />
    </>
  );
}
