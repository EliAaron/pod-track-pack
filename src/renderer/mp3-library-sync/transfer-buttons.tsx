import { ArrowLeft, ArrowRight, Copy } from "lucide-react";
import type { OfBothLibraries } from "@shared/mp3-library-sync/sync-plan";
import { SelectionBarButton } from "@/components/selection-bar";
import { NotEnoughRoomDialog } from "@/mp3-library/not-enough-room-dialog";
import { useHasRoomForButtonWords } from "@/mp3-library-lists/list-width";
import type { SyncSide } from "./use-library-sync";
import { useTickedFilesTransfer } from "./use-ticked-files-transfer";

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
 * when they take more than its free space. Copy is off when the other library has all of them already. From
 * a library that is read-only files are only copied, and to one nothing can be.
 */
export function TransferButtons({ source, target, targetSide, isBlocked }: TransferButtonsProps) {
  const { hasFilesToCopy, start, roomQuestion } = useTickedFilesTransfer(source, target);
  const showsWords = useHasRoomForButtonWords();
  if (target.isReadOnly) {
    return (
      <span className="truncate text-xs text-muted-foreground">{target.name} is read-only</span>
    );
  }
  return (
    <>
      <SelectionBarButton
        label={showsWords ? "Copy" : `Copy to ${target.name}`}
        showsLabel={showsWords}
        isDisabled={isBlocked || !hasFilesToCopy}
        onClick={() => start("copy")}
      >
        <Copy />
      </SelectionBarButton>
      {!source.isReadOnly && (
        <SelectionBarButton
          label={showsWords ? "Move" : `Move to ${target.name}`}
          showsLabel={showsWords}
          isDisabled={isBlocked}
          onClick={() => start("move")}
        >
          {targetSide === "left" ? <ArrowLeft /> : <ArrowRight />}
        </SelectionBarButton>
      )}
      <NotEnoughRoomDialog {...roomQuestion} />
    </>
  );
}
