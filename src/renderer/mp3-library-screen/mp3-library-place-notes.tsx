import { Link, Lock } from "lucide-react";
import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { FailureNote } from "@/components/failure-note";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { LibraryPageControls } from "./library-page-controls";

/** Props of `Mp3LibraryPlaceLine`. */
interface Mp3LibraryPlaceLineProps {
  /** Why the last work with the library's files left some as they were; null when it didn't. */
  failureReason: string | null;
}

/**
 * The line at the top of an MP3 library's page: at the left where it is, or that it isn't connected, and
 * what went wrong (see `Mp3LibraryPlaceNotes`); at the right its switch and the button for its settings.
 */
export function Mp3LibraryPlaceLine({ failureReason }: Mp3LibraryPlaceLineProps) {
  return (
    // The line keeps its height, whatever its notes say: what is below stays where it is
    <div className="mb-2 flex min-h-8 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
      <Mp3LibraryPlaceNotes failureReason={failureReason} />
      <LibraryPageControls />
    </div>
  );
}

/**
 * Where the MP3 library is, e.g. "F:\Podcasts", or that it isn't connected; that it is read-only, or shared
 * by a link, where it is; and why the last work with its files left some as they were, when it did.
 */
function Mp3LibraryPlaceNotes({ failureReason }: Mp3LibraryPlaceLineProps) {
  const place = useMp3LibraryStatus(describePlace);
  const isReadOnly = useMp3LibraryStatus(
    ({ isKnown, abilities }) => isKnown && abilities.isReadOnly,
  );
  const isShared = useMp3LibraryStatus((status) => status.sharedLink !== null);
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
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
      {isShared && (
        <span className="flex animate-in items-center gap-1.5 text-emerald-300 duration-standard fade-in">
          <Link className="size-3.5" />
          Shared by link
        </span>
      )}
      {failureReason && <FailureNote reason={failureReason} />}
    </span>
  );
}

/** Writes where the MP3 library is, or that it isn't connected; null until that is known. */
function describePlace({
  isKnown,
  presence,
  location,
  absenceReason,
}: Mp3LibraryStatus): string | null {
  if (!isKnown) {
    return null;
  }
  return presence === "connected" ? location : (absenceReason ?? "Not connected");
}
