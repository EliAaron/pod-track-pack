import { cn } from "cn";
import { OpeningPart } from "@/components/opening-part";
import { WithTooltip } from "@/components/with-tooltip";
import { useLastPresent } from "@/hooks/use-last-present";
import { ConnectionLight } from "@/mp3-library/connection-light";
import { describeLibrary } from "@/mp3-library/library-descriptions";
import { useMissingRoomBytes } from "@/mp3-library/library-room";
import { MissingRoomSign } from "@/mp3-library/missing-room-sign";
import { Mp3LibraryIdContext } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { showMp3LibraryTab } from "@/mp3-library/shown-mp3-library";

/** Props of `Mp3LibraryTabs`. */
interface Mp3LibraryTabsProps {
  libraryIds: readonly string[];
  shownLibraryId: string | undefined;
}

/** The tabs of several MP3 libraries; a click shows the library's page. */
export function Mp3LibraryTabs({ libraryIds, shownLibraryId }: Mp3LibraryTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="MP3 libraries"
      className="flex min-w-0 flex-wrap gap-1 rounded-lg bg-white/5 p-1"
    >
      {libraryIds.map((libraryId) => (
        <Mp3LibraryIdContext key={libraryId} value={libraryId}>
          <Mp3LibraryTab
            isShown={libraryId === shownLibraryId}
            onShow={() => showMp3LibraryTab(libraryId)}
          />
        </Mp3LibraryIdContext>
      ))}
    </div>
  );
}

/** Props of `Mp3LibraryTab`. */
interface Mp3LibraryTabProps {
  isShown: boolean;
  onShow: () => void;
}

/**
 * An MP3 library's tab: a light that is lit while the library is connected, its name, how many files wait
 * for it, and a warning sign while they don't all fit; more shows on hover. The number and the sign open
 * and close smoothly as they come and go.
 */
function Mp3LibraryTab({ isShown, onShow }: Mp3LibraryTabProps) {
  const status = useMp3LibraryStatus();
  const missingBytes = useMissingRoomBytes();
  return (
    <WithTooltip text={describeLibrary(status, missingBytes)}>
      <button
        type="button"
        role="tab"
        aria-selected={isShown}
        onClick={onShow}
        className={cn(
          "flex items-center rounded-md px-3 py-1 text-sm whitespace-nowrap transition-colors",
          isShown ? "bg-white/15 text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        <ConnectionLight isConnected={status.folderPath !== null} />
        <bdi className="ml-2 max-w-48 truncate">{status.name}</bdi>
        <WaitingCountMark count={status.waitingFiles.count} />
        <OpeningPart isOpen={missingBytes > 0}>
          <span className="flex pl-2">
            <MissingRoomSign />
          </span>
        </OpeningPart>
      </button>
    </WithTooltip>
  );
}

/** How many files wait for the library, in a small round field; nothing while none does. */
function WaitingCountMark({ count }: { count: number }) {
  const shownCount = useLastPresent(count > 0 ? count : null);
  return (
    <OpeningPart isOpen={count > 0}>
      <span className="flex pl-2">
        <span className="min-w-5 rounded-full bg-sky-300/15 px-1.5 text-center text-xs leading-5 text-sky-100 tabular-nums">
          {shownCount}
        </span>
      </span>
    </OpeningPart>
  );
}
