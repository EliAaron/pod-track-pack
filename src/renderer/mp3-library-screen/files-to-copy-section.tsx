import { memo } from "react";
import { PageLinkButtons } from "@/components/page-link-buttons";
import { AutomaticCopyingChoice } from "@/mp3-library/automatic-copying-choice";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { MP3_LIBRARY_KIND_LOOKS } from "@/mp3-library/mp3-library-kind-looks";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { useIsMp3LibraryPageInSight } from "@/mp3-library/shown-mp3-library";
import { useAutomaticCopying } from "@/mp3-library/use-automatic-copying";
import { FileListSection } from "@/mp3-library-lists/file-list-section";
import { FileRow } from "@/mp3-library-lists/file-row";
import type { FileRowState } from "@/mp3-library-lists/file-row-state";
import { LibraryPlaceNote } from "@/mp3-library-lists/library-place-note";
import { useListedLibrary } from "@/mp3-library-lists/use-listed-library";
import { useMp3LibraryListing } from "@/mp3-library-lists/use-mp3-library-listing";
import { CopyToLibrary } from "./copy-to-library";

/**
 * What is in an MP3 library whose files can only be copied from it, by album: with the switch that has its
 * new files copied by themselves, and while files are ticked, the button that copies these. Without files a
 * note stands in their place.
 */
export function FilesToCopySection() {
  const libraryId = useMp3LibraryId();
  const libraryName = useMp3LibraryStatus((status) => status.name);
  const kindId = useMp3LibraryStatus((status) => status.kindId);
  const { reading, reload } = useMp3LibraryListing(libraryId, {
    isInSight: useIsMp3LibraryPageInSight(libraryId),
    // Its files come and go without the app: what is there is read anew each time the page is shown
    isFollowedOutOfSight: false,
  });
  const files = useListedLibrary(libraryId, reading);
  if (files.albums.length === 0) {
    return (
      <LibraryPlaceNote
        isRead={reading !== null}
        isWhole={reading?.isWhole ?? false}
        onReadAgain={() => void reload()}
        isCompact={false}
      />
    );
  }
  return (
    <div className="flex min-h-0 flex-1 animate-in flex-col text-sm duration-standard fade-in">
      <FileListSection
        title="In"
        libraryName={libraryName}
        icon={MP3_LIBRARY_KIND_LOOKS[kindId].icon}
        files={files}
        height="rest"
        actions={<CopyAutomatically />}
        selectionActions={<CopyToLibrary files={files} />}
        renderFileRow={renderFileRow}
      />
    </div>
  );
}

/** The library's `Copy automatically`, in its list's heading: the same setting as on the Settings screen. */
function CopyAutomatically() {
  const { automaticCopying, changeAutomaticCopying } = useAutomaticCopying();
  return (
    <span className="text-xs whitespace-nowrap text-muted-foreground">
      <AutomaticCopyingChoice
        automaticCopying={automaticCopying}
        onChange={changeAutomaticCopying}
      />
    </span>
  );
}

/** The row of one file, with the buttons of the page it came from, drawn again only when it changes. */
const FileToCopyRow = memo(function FileToCopyRow(row: FileRowState) {
  return <FileRow {...row} buttons={<PageLinkButtons url={row.file.pageUrl} size="small" />} />;
});

function renderFileRow(row: FileRowState) {
  return <FileToCopyRow {...row} />;
}
