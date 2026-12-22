import { useState } from "react";
import type { LinkedItem, Mp3FileTags } from "@shared/single-link/linked-item";
import { LabeledField } from "@/components/labeled-field";
import { SettingCheckbox } from "@/components/setting-checkbox";
import { Input } from "@/components/ui/input";
import { useLatestDownload } from "@/downloads/downloads-status";
import { useAppFolders } from "@/folders/app-folders";
import { formatSortableDate } from "@/format/formats";
import { downloadLinkedMp3File } from "@/platform/single-link";
import { DownloadButtonRow } from "./download-button-row";
import { QueueRequestNote } from "./queue-request-note";
import { useQueueRequest } from "./use-queue-request";

/** The tags typed into boxes (the cover is a checkbox). */
type TextTagKey = "title" | "artist" | "album" | "date";

/** The tag boxes, in their order on the panel. */
const TAG_FIELDS: readonly { key: TextTagKey; label: string; placeholder?: string }[] = [
  { key: "title", label: "Title (the file is named by it)" },
  { key: "artist", label: "Artist" },
  { key: "album", label: "Album" },
  { key: "date", label: "Date", placeholder: "e.g. 2026-12-19, or 2026" },
];

/** Props of `Mp3FileDownloadPanel`. */
interface Mp3FileDownloadPanelProps {
  item: LinkedItem;
}

/**
 * Saves a linked item as an MP3 file of its own, in the audio folder: its tags as the user sets them
 * (filled in from the item at first), whether its picture is stored as the cover, the Download button
 * with the file's estimated size, and how the download goes.
 */
export function Mp3FileDownloadPanel({ item }: Mp3FileDownloadPanelProps) {
  const [tags, setTags] = useState<Mp3FileTags>(() => createFirstTags(item));
  const { state, ask } = useQueueRequest();
  const download = useLatestDownload({
    form: "mp3File",
    episodeKey: item.episodeKey,
    channelId: null,
  });
  const audioFolderPath = useAppFolders()?.audioFolderPath;
  const changeTags = (changes: Partial<Mp3FileTags>) =>
    setTags((current) => ({ ...current, ...changes }));
  const canDownload = tags.title.trim() !== "" && state.step !== "asking";

  return (
    <div className="flex animate-in flex-col gap-3 duration-standard fade-in">
      <div className="grid grid-cols-3 gap-3">
        {TAG_FIELDS.map((field) => (
          <LabeledField
            key={field.key}
            label={field.label}
            className={field.key === "title" ? "col-span-3" : undefined}
          >
            <Input
              dir="auto"
              value={tags[field.key]}
              placeholder={field.placeholder}
              onChange={(event) => changeTags({ [field.key]: event.target.value })}
            />
          </LabeledField>
        ))}
      </div>
      {item.pictureUrl !== null && (
        <SettingCheckbox
          label="Store the picture in the file as its cover"
          isChecked={tags.hasCover}
          onChange={(hasCover) => changeTags({ hasCover })}
        />
      )}
      <p className="text-xs text-muted-foreground">
        Saved in {audioFolderPath ?? "the audio folder"}; it isn&apos;t sent to the MP3 library.
      </p>
      <DownloadButtonRow
        label="Download as MP3"
        isDisabled={!canDownload}
        estimatedSizeBytes={item.estimatedSoundSizeBytes}
        onClick={() => ask(() => downloadLinkedMp3File(item.link, tags))}
      />
      <QueueRequestNote state={state} download={download} />
    </div>
  );
}

/** The tags the panel starts with: the item's title, its show as artist and album, and its date. */
function createFirstTags(item: LinkedItem): Mp3FileTags {
  return {
    title: item.title,
    artist: item.sourceName,
    album: item.sourceName,
    date: item.publishedAt === null ? "" : formatSortableDate(item.publishedAt),
    hasCover: item.pictureUrl !== null,
  };
}
