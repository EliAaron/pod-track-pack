import { useState } from "react";
import type { AudioFormat, LinkedItem } from "@shared/single-link/linked-item";
import { SettingSelect } from "@/components/setting-select";
import { useLatestDownload } from "@/downloads/downloads-status";
import { useAppFolders } from "@/folders/app-folders";
import { formatSize } from "@/format/formats";
import { downloadLinkedOriginalAudio } from "@/platform/single-link";
import { DownloadButtonRow } from "./download-button-row";
import { QueueRequestNote } from "./queue-request-note";
import { useQueueRequest } from "./use-queue-request";

/** Props of `OriginalAudioDownloadPanel`. */
interface OriginalAudioDownloadPanelProps {
  /** An item whose source offers its own sound (it has audio formats). */
  item: LinkedItem;
}

/**
 * Saves a linked item's sound as its source has it, in the audio folder: the sound, chosen from those
 * the source offers where it offers more than one (each with its estimated size), the Download button,
 * and how the download goes.
 */
export function OriginalAudioDownloadPanel({ item }: OriginalAudioDownloadPanelProps) {
  const [formatId, setFormatId] = useState(item.audioFormats[0]?.id ?? "");
  const { state, ask } = useQueueRequest();
  const download = useLatestDownload({
    form: "originalAudio",
    episodeKey: item.episodeKey,
    channelId: null,
  });
  const audioFolderPath = useAppFolders()?.audioFolderPath;
  const chosenFormat = item.audioFormats.find((format) => format.id === formatId);

  return (
    <div className="flex animate-in flex-col gap-3 duration-standard fade-in">
      {item.audioFormats.length > 1 ? (
        <SettingSelect
          label="Sound"
          value={formatId}
          options={item.audioFormats.map(toFormatOption)}
          onChange={setFormatId}
        />
      ) : (
        <p>
          <span className="text-muted-foreground">Sound: </span>
          {chosenFormat?.label}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Saved as it is, without converting or new tags, in {audioFolderPath ?? "the audio folder"};
        it isn&apos;t sent to the MP3 library.
      </p>
      <DownloadButtonRow
        label="Download the audio"
        isDisabled={chosenFormat === undefined || state.step === "asking"}
        estimatedSizeBytes={chosenFormat?.estimatedSizeBytes ?? null}
        onClick={() => ask(() => downloadLinkedOriginalAudio(item.link, formatId))}
      />
      <QueueRequestNote state={state} download={download} />
    </div>
  );
}

/** A sound as the list shows it, e.g. "Opus, 135 kbps (WEBM), about 58 MB". */
function toFormatOption({ id, label, estimatedSizeBytes }: AudioFormat) {
  return {
    value: id,
    label:
      estimatedSizeBytes === null ? label : `${label}, about ${formatSize(estimatedSizeBytes)}`,
  };
}
