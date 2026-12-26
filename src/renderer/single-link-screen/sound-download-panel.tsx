import { useState } from "react";
import { getChannelTagName } from "@shared/channels/channel";
import type { LinkedItem } from "@shared/single-link/linked-item";
import { useChannelOverviews } from "@/channels/channels-status";
import { LabeledField } from "@/components/labeled-field";
import { useLatestDownload } from "@/downloads/downloads-status";
import { Input } from "@/components/ui/input";
import { SendToChoice } from "@/mp3-library/send-to-choice";
import { downloadLinkedSound } from "@/platform/single-link";
import { DownloadButtonRow } from "./download-button-row";
import { QueueRequestNote } from "./queue-request-note";
import { useAlbumDestinations } from "./use-album-destinations";
import { useQueueRequest } from "./use-queue-request";

/** Props of `SoundDownloadPanel`. */
interface SoundDownloadPanelProps {
  item: LinkedItem;
}

/**
 * Downloads a linked item as an MP3 file for the MP3 library: the album it is tagged with (one of the
 * channels' albums at a click, or a name typed in), with several libraries which of them it goes to, the
 * Download button with the file's estimated size, and how the download goes.
 */
export function SoundDownloadPanel({ item }: SoundDownloadPanelProps) {
  const [albumName, setAlbumName] = useState(item.sourceName);
  const destinations = useAlbumDestinations(albumName);
  const { state, ask } = useQueueRequest();
  const download = useLatestDownload({
    form: "sound",
    episodeKey: item.episodeKey,
    channelId: null,
  });
  const canDownload = albumName.trim() !== "" && state.step !== "asking";

  return (
    <div className="flex animate-in flex-col gap-3 duration-standard fade-in">
      <LabeledField label="Album">
        <Input
          dir="auto"
          value={albumName}
          onChange={(event) => setAlbumName(event.target.value)}
        />
      </LabeledField>
      <ChannelAlbumChoices onChoose={setAlbumName} />
      {destinations.areChoosable ? (
        <SendToChoice chosenLibraryIds={destinations.libraryIds} onChange={destinations.choose} />
      ) : (
        <p className="text-xs text-muted-foreground">Sent with the next Send to MP3 library.</p>
      )}
      <DownloadButtonRow
        label="Download for MP3 library"
        isDisabled={!canDownload}
        estimatedSizeBytes={item.estimatedSoundSizeBytes}
        onClick={() =>
          ask(() =>
            downloadLinkedSound(item.link, albumName.trim(), destinations.handChosenLibraryIds),
          )
        }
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
      <span className="text-xs text-muted-foreground">Channel albums:</span>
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
