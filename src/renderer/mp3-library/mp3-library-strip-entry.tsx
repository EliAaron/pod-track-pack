import { cn } from "cn";
import { OpeningPart } from "@/components/opening-part";
import { WithTooltip } from "@/components/with-tooltip";
import { useLastPresent } from "@/hooks/use-last-present";
import { ConnectionLight } from "./connection-light";
import { describeLibrary } from "./library-descriptions";
import { useMissingRoomBytes } from "./library-room";
import { MissingRoomSign } from "./missing-room-sign";
import { useMp3LibraryOwnAction } from "./mp3-library-action";
import { Mp3LibraryActionNote } from "./mp3-library-action-note";
import { useMp3LibraryStatus } from "./mp3-library-status";
import { Mp3LibraryTransferStripEntry } from "./mp3-library-transfer-strip-entry";
import { showMp3LibraryPage } from "./shown-mp3-library";

/**
 * One of several MP3 libraries in the strip along the window's bottom: a light that is lit while it is
 * connected, its name, how many files wait for it, with a warning sign while they don't all fit, or how far
 * a sending to it or an organizing is. More shows on hover, and a click shows its page. What comes and goes
 * opens and closes smoothly, so the libraries before it move gently: also how far a copying between it and
 * another library is, before the first of the two.
 */
export function Mp3LibraryStripEntry() {
  const status = useMp3LibraryStatus();
  const action = useMp3LibraryOwnAction(status.id);
  const lastAction = useLastPresent(action);
  const missingBytes = useMissingRoomBytes();
  const isConnected = status.folderPath !== null;
  return (
    <span className="flex items-center">
      <Mp3LibraryTransferStripEntry />
      <WithTooltip text={describeLibrary(status, missingBytes)} side="top">
        <button
          type="button"
          onClick={() => showMp3LibraryPage(status.id)}
          className="flex items-center transition-colors hover:text-foreground"
        >
          <ConnectionLight isConnected={isConnected} />
          <bdi
            className={cn(
              "ml-1.5 max-w-32 truncate transition-colors duration-standard",
              isConnected && "text-foreground",
            )}
          >
            {status.name}
          </bdi>
          <OpeningPart isOpen={action === null}>
            <WaitingCount count={status.waitingFiles.count} />
          </OpeningPart>
          <OpeningPart isOpen={missingBytes > 0}>
            <span className="flex pl-1.5">
              <MissingRoomSign />
            </span>
          </OpeningPart>
        </button>
      </WithTooltip>
      <OpeningPart isOpen={action !== null}>
        <span className="flex pl-2">
          {lastAction && <Mp3LibraryActionNote action={lastAction} isAmongOthers />}
        </span>
      </OpeningPart>
    </span>
  );
}

/** How many files wait, e.g. "3 to send"; the number alone in a narrow window. */
function WaitingCount({ count }: { count: number }) {
  return (
    <span className="pl-1.5 tabular-nums">
      {count}
      <span className="hidden @4xl:inline"> to send</span>
    </span>
  );
}
