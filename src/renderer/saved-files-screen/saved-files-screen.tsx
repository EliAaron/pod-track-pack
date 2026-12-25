import { useMemo, useState } from "react";
import { FolderDown, X } from "lucide-react";
import type { SavedFile, SavedFileForm } from "@shared/saved-files/saved-files-ipc";
import { DeleteFilesButton } from "@/components/delete-files-button";
import { EmptyNote } from "@/components/empty-note";
import { FailureNote } from "@/components/failure-note";
import { ScreenPage } from "@/components/screen-page";
import { SegmentedChoice } from "@/components/segmented-choice";
import { Button } from "@/components/ui/button";
import { formatCount, formatSize } from "@/format/formats";
import { sumSizes } from "@/format/sum-sizes";
import { useFadingDepartures } from "@/hooks/use-fading-departures";
import { useStableCallback } from "@/hooks/use-stable-callback";
import type { SettingOption } from "@/settings/setting-options";
import { useTickedKeys } from "@/state/ticked-keys";
import { RemovalNote } from "./removal-note";
import { SavedFileList } from "./saved-file-list";
import { useSavedFileActions, type SavedFileActions } from "./use-saved-file-actions";
import { useHaveSavedFilesArrived, useSavedFiles } from "./use-saved-files";

/** What a saved file is to the user. */
type SavedMedium = "audio" | "video" | "other";

/** Which saved files the list shows. */
type MediaChoice = "all" | SavedMedium;

const MEDIA_OPTIONS: readonly SettingOption<MediaChoice>[] = [
  { value: "all", label: "All" },
  { value: "audio", label: "Audio" },
  { value: "video", label: "Video" },
  { value: "other", label: "Other" },
];

const MEDIA_BY_FORM: Readonly<Record<SavedFileForm, SavedMedium>> = {
  mp3File: "audio",
  originalAudio: "audio",
  video: "video",
  linkedFile: "other",
};

/** What is said while there is nothing to show, by which files are chosen. */
const EMPTY_TITLES: Readonly<Record<MediaChoice, string>> = {
  all: "No saved files",
  audio: "No audio files",
  video: "No videos",
  other: "No other files",
};

/**
 * The Saved files screen: every file the app downloaded for itself (audio, videos, the files of other
 * links), not for the MP3 library, that is still where it was saved, the latest first: each to be opened,
 * shown in its folder, taken off the list, or deleted, and the ticked ones together.
 */
export function SavedFilesScreen() {
  const hasArrived = useHaveSavedFilesArrived();
  const [media, setMedia] = useState<MediaChoice>("all");
  const { files, leavingKeys } = useSavedFilesOfMedia(media);
  const fileIds = useMemo(() => listFileIds(files), [files]);
  const ticks = useTickedKeys(fileIds);
  const toggleTicked = useStableCallback(ticks.toggleTicked);
  const tickedFiles = files.filter((file) => ticks.tickedKeys.has(file.id));
  const { actions, failureReason, removedCount, undoRemoval } = useSavedFileActions();

  return (
    <ScreenPage
      title="Saved files"
      subtitle={<SavedFilesSummary files={files} failureReason={failureReason} />}
      actions={
        <>
          <SegmentedChoice
            label="Shown files"
            value={media}
            options={MEDIA_OPTIONS}
            onChange={setMedia}
            isCompact
          />
          <TickedFilesButtons files={tickedFiles} actions={actions} />
        </>
      }
      contentClassName="relative"
    >
      {files.length > 0 ? (
        <SavedFileList
          files={files}
          leavingIds={leavingKeys}
          ticks={{ ...ticks, toggleTicked }}
          actions={actions}
        />
      ) : (
        hasArrived && (
          <EmptyNote icon={FolderDown} title={EMPTY_TITLES[media]}>
            Files saved outside the MP3 library appear here.
          </EmptyNote>
        )
      )}
      <RemovalNote removedCount={removedCount} onUndo={undoRemoval} />
    </ScreenPage>
  );
}

/** The saved files of the chosen media, with the ids of those fading out as they leave the list. */
function useSavedFilesOfMedia(media: MediaChoice) {
  const { shownList, leavingKeys } = useFadingDepartures(useSavedFiles(), listFileIds);
  const files = useMemo(
    () => shownList.filter((file) => isOfMedia(file, media)),
    [shownList, media],
  );
  return { files, leavingKeys };
}

/** Props of `SavedFilesSummary`. */
interface SavedFilesSummaryProps {
  files: readonly SavedFile[];
  failureReason: string | null;
}

/** How many files are shown and their size, and why the last request failed, if it did. */
function SavedFilesSummary({ files, failureReason }: SavedFilesSummaryProps) {
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {files.length > 0 && `${formatCount(files.length, "file")} · ${formatSize(sumSizes(files))}`}
      {failureReason && <FailureNote reason={failureReason} />}
    </span>
  );
}

/** Props of `TickedFilesButtons`. */
interface TickedFilesButtonsProps {
  /** The ticked files. */
  files: readonly SavedFile[];
  actions: SavedFileActions;
}

/** The buttons for the ticked files together: Remove from list, and Delete. */
function TickedFilesButtons({ files, actions }: TickedFilesButtonsProps) {
  const fileIds = listFileIds(files);
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        disabled={files.length === 0}
        onClick={() => actions.removeFromList(fileIds)}
      >
        <X />
        Remove from list
      </Button>
      <DeleteFilesButton
        files={files}
        consequence="Moved to the Recycle Bin."
        onDelete={() => actions.deleteFiles(fileIds)}
      />
    </>
  );
}

function listFileIds(files: readonly SavedFile[]): string[] {
  return files.map((file) => file.id);
}

function isOfMedia(file: SavedFile, media: MediaChoice): boolean {
  return media === "all" || MEDIA_BY_FORM[file.form] === media;
}
