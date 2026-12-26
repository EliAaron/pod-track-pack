import { OpeningPart } from "@/components/opening-part";
import { useLastPresent } from "@/hooks/use-last-present";
import { useMp3LibraryTransfer } from "./mp3-library-action";
import { Mp3LibraryActionNote } from "./mp3-library-action-note";
import { useMp3LibraryId } from "./mp3-library-id";
import { useMp3LibraryIds, useMp3LibraryStatusOf } from "./mp3-library-status";
import { showMp3LibrarySyncPage } from "./shown-mp3-library";

/**
 * How far a copying between the MP3 library and another one is, in the strip before the first of the two:
 * it opens and closes smoothly, so what is before it moves gently. A click shows the Sync page.
 */
export function Mp3LibraryTransferStripEntry() {
  const libraryId = useMp3LibraryId();
  const isFirstOfTwo = useIsFirstOfTransfer(libraryId);
  const transfer = useMp3LibraryTransfer(libraryId);
  const action = isFirstOfTwo ? transfer : null;
  const lastAction = useLastPresent(action);
  return (
    <OpeningPart isOpen={action !== null}>
      <span className="flex pr-5">
        {lastAction && (
          <button
            type="button"
            onClick={showMp3LibrarySyncPage}
            className="transition-opacity hover:opacity-80"
          >
            <Mp3LibraryActionNote action={lastAction} isAmongOthers />
          </button>
        )}
      </span>
    </OpeningPart>
  );
}

/** Returns true for the first, in the libraries' order, of the two that files are copied between now. */
function useIsFirstOfTransfer(libraryId: string): boolean {
  const libraryIds = useMp3LibraryIds();
  const otherLibraryId = useMp3LibraryStatusOf(libraryId, ({ transfer }) =>
    transfer?.sourceLibraryId === libraryId ? transfer.targetLibraryId : transfer?.sourceLibraryId,
  );
  return (
    otherLibraryId !== undefined &&
    libraryIds.indexOf(libraryId) < libraryIds.indexOf(otherLibraryId)
  );
}
