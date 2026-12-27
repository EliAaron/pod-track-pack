import { memo } from "react";
import { useMp3LibraryTransfer } from "@/mp3-library/mp3-library-action";
import { Mp3LibraryActionPanel } from "@/mp3-library/mp3-library-action-panel";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { FilesToCopySection } from "./files-to-copy-section";
import { Mp3LibraryPlaceLine } from "./mp3-library-place-notes";

/**
 * The page of an MP3 library whose files can only be copied from it: a line with where it is and what went
 * wrong, how far a copying from it is, and what is in it. Memoized, as `Mp3LibraryPage` is.
 */
export const ReadOnlyLibraryPage = memo(function ReadOnlyLibraryPage() {
  const isKnown = useMp3LibraryStatus((status) => status.isKnown);
  const failureReason = useMp3LibraryStatus((status) => status.transferFailureReason);
  const transfer = useMp3LibraryTransfer(useMp3LibraryId());
  return (
    <>
      <Mp3LibraryPlaceLine failureReason={failureReason} />
      <Mp3LibraryActionPanel action={transfer} />
      {isKnown && <FilesToCopySection />}
    </>
  );
});
