import { useState } from "react";
import { getChannelTagName } from "@shared/channels/channel";
import type { LinkedItem } from "@shared/single-link/linked-item";
import { useChannelOverviews } from "@/channels/channels-status";
import { LabeledField } from "@/components/labeled-field";
import { useLatestDownload } from "@/downloads/downloads-status";
import { Input } from "@/components/ui/input";
import { downloadLinkedSound } from "@/platform/single-link";
import { DownloadButtonRow } from "./download-button-row";
import { QueueRequestNote } from "./queue-request-note";
import { useQueueRequest } from "./use-queue-request";

/** Props of `SoundDownloadPanel`. */
interface SoundDownloadPanelProps {
  item: LinkedItem;
}

/**
 * Downloads a linked item as an MP3 file for the MP3 library: the album it is tagged with (one of the
 * channels' albums at a click, or a name typed in), the Download button with the file's estimated size,
 * and how the download goes.
 */
export function SoundDownloadPanel({ item }: SoundDownloadPanelProps) {
  const [albumName, setAlbumName] = useState(item.sourceName);
  const { state, ask } = useQueueRequest();
  const download = useLatestDownload({
    form: "sound",
    episodeKey: item.episodeKey,
    channelId: null,
  });
  const canDownload = albumName.trim() !== "" && state.step !== "asking";

  return (
    <div className="flex animate-in flex-col gap-3 duration-standard fade-in">
      <LabeledField label="Album in the MP3 library">
        <Input
          dir="auto"
          value={albumName}
          onChange={(event) => setAlbumName(event.target.value)}
        />
      </LabeledField>
      <ChannelAlbumChoices onChoose={setAlbumName} />
      <p className="text-xs text-muted-foreground">
        It waits in the waiting folder with the channels&apos; episodes, and is sent to the MP3
        library with them.
      </p>
      <DownloadButtonRow
        label="Download for the MP3 library"
        isDisabled={!canDownload}
        estimatedSizeBytes={item.estimatedSoundSizeBytes}
        onClick={() => ask(() => downloadLinkedSound(item.link, albumName.trim()))}
      />
      <QueueRequestNote state={state} download={download} />
    </div>
  );
}

/** The channels' albums as small buttons; a click takes one as the album. Nothing without channels. */
function ChannelAlbumChoices({ onChoose }: { onChoose: (albumName: string) => void }) {
  const overviews = useChannelOverviews();
  const albumNames = [...new Set(overviews.map(({ channel }) => getChannelTagName(channel)))];
  if (albumNames.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-muted-foreground">Your channels&apos; albums:</span>
      {albumNames.map((albumName) => (
        <button
          key={albumName}
          type="button"
          dir="auto"
          onClick={() => onChoose(albumName)}
          className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
        >
          {albumName}
        </button>
      ))}
    </div>
  );
}
