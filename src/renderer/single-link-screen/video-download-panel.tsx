import { useState } from "react";
import type { LinkedItem, VideoQuality } from "@shared/single-link/linked-item";
import { SettingSelect } from "@/components/setting-select";
import { useLatestDownload } from "@/downloads/downloads-status";
import { useAppFolders } from "@/folders/app-folders";
import { formatSize } from "@/format/formats";
import { downloadLinkedVideo } from "@/platform/single-link";
import { DownloadButtonRow } from "./download-button-row";
import { QueueRequestNote } from "./queue-request-note";
import { useQueueRequest } from "./use-queue-request";

/** Props of `VideoDownloadPanel`. */
interface VideoDownloadPanelProps {
  /** An item that can be saved as a video (it has video qualities). */
  item: LinkedItem;
}

/**
 * Saves a linked video as a video file: its quality, chosen from the ones the item is offered in (each
 * with its estimated size), where it is saved, the Download button, and how the download goes.
 */
export function VideoDownloadPanel({ item }: VideoDownloadPanelProps) {
  const [qualityId, setQualityId] = useState(item.videoQualities[0]?.id ?? "");
  const { state, ask } = useQueueRequest();
  const download = useLatestDownload({
    form: "video",
    episodeKey: item.episodeKey,
    channelId: null,
  });
  const videosFolderPath = useAppFolders()?.videosFolderPath;
  const chosenQuality = item.videoQualities.find((quality) => quality.id === qualityId);

  return (
    <div className="flex animate-in flex-col gap-3 duration-standard fade-in">
      <SettingSelect
        label="Quality"
        value={qualityId}
        options={item.videoQualities.map(toQualityOption)}
        onChange={setQualityId}
      />
      <p className="text-xs text-muted-foreground">
        Saved as an MP4 file in {videosFolderPath ?? "the videos folder"}.
      </p>
      <DownloadButtonRow
        label="Download the video"
        isDisabled={chosenQuality === undefined || state.step === "asking"}
        estimatedSizeBytes={chosenQuality?.estimatedSizeBytes ?? null}
        onClick={() => ask(() => downloadLinkedVideo(item.link, qualityId))}
      />
      <QueueRequestNote state={state} download={download} />
    </div>
  );
}

/** A quality as the list shows it, e.g. "720p (about 120 MB)". */
function toQualityOption({ id, label, estimatedSizeBytes }: VideoQuality) {
  return {
    value: id,
    label:
      estimatedSizeBytes === null ? label : `${label} (about ${formatSize(estimatedSizeBytes)})`,
  };
}
