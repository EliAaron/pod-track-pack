import { Lock } from "lucide-react";
import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { FailureNote } from "@/components/failure-note";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { LibrarySharing } from "./library-sharing";

/** Props of `Mp3LibraryPlaceLine`. */
interface Mp3LibraryPlaceLineProps {
  /** Why the last work with the library's files left some as they were; null when it didn't. */
  failureReason: string | null;
}

/**
 * The line at the top of the page of one of several MP3 libraries: where it is, or that it isn't connected,
 * and what went wrong (see `Mp3LibraryPlaceNotes`).
 */
export function Mp3LibraryPlaceLine({ failureReason }: Mp3LibraryPlaceLineProps) {
  return (
    // The line keeps its height, with buttons in it or without: what is below stays where it is
    <div className="mb-2 flex min-h-6 shrink-0 items-center text-sm text-muted-foreground">
      <Mp3LibraryPlaceNotes saysWhenAway failureReason={failureReason} />
    </div>
  );
}

/** Props of `Mp3LibraryPlaceNotes`. */
interface Mp3LibraryPlaceNotesProps extends Mp3LibraryPlaceLineProps {
  /** True to say so while the MP3 library isn't connected; otherwise nothing stands there then. */
  saysWhenAway?: boolean;
}

/**
 * Where the MP3 library is, while it is connected, e.g. "F:\Podcasts", with its sharing where it can be
 * shared; that it is read-only, where it is; and why the last work with its files left some as they were,
 * when it did.
 */
export function Mp3LibraryPlaceNotes({
  saysWhenAway = false,
  failureReason,
}: Mp3LibraryPlaceNotesProps) {
  const place = useMp3LibraryStatus((status) => describePlace(status, saysWhenAway));
  const isReadOnly = useMp3LibraryStatus(
    ({ isKnown, abilities }) => isKnown && abilities.isReadOnly,
  );
  const isSharingOffered = useMp3LibraryStatus(
    ({ presence, abilities }) => presence === "connected" && abilities.canBeShared,
  );
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {place !== null && (
        <span key={place} className="animate-in duration-standard fade-in">
          <bdi>{place}</bdi>
        </span>
      )}
      {isReadOnly && (
        <span className="flex animate-in items-center gap-1.5 duration-standard fade-in">
          <Lock className="size-3.5" />
          Read-only
        </span>
      )}
      {isSharingOffered && <LibrarySharing />}
      {failureReason && <FailureNote reason={failureReason} />}
    </span>
  );
}

/** Writes where the MP3 library is, or that it isn't connected where that is to be said; null for nothing. */
function describePlace(
  { isKnown, presence, location, absenceReason }: Mp3LibraryStatus,
  saysWhenAway: boolean,
): string | null {
  if (!isKnown) {
    return null;
  }
  if (presence === "connected") {
    return location;
  }
  return saysWhenAway ? (absenceReason ?? "Not connected") : null;
}
