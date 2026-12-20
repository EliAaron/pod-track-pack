import { Download, EyeOff, Undo2 } from "lucide-react";
import type { ChannelEpisode, EpisodeRef } from "@shared/episodes/channel-episode";
import { Button } from "@/components/ui/button";
import { formatSize } from "@/format/formats";
import { downloadEpisodes, hideEpisodes, unhideEpisodes } from "@/platform/episodes";

/** Props of `TickedEpisodesActions`. */
interface TickedEpisodesActionsProps {
  tickedEpisodes: readonly ChannelEpisode[];
  /** Called once an action was asked for, e.g. to untick everything. */
  onActionAsked: () => void;
}

/**
 * What can be done with the ticked episodes of a list: how many are ticked and how much they take, then
 * Download, Hide, and (while hidden ones are ticked) Unhide.
 */
export function TickedEpisodesActions({
  tickedEpisodes,
  onActionAsked,
}: TickedEpisodesActionsProps) {
  const hiddenEpisodes = tickedEpisodes.filter((episode) => episode.mark === "hidden");
  const shownEpisodes = tickedEpisodes.filter((episode) => episode.mark !== "hidden");
  const run = (action: (refs: EpisodeRef[]) => Promise<void>, episodes: ChannelEpisode[]) => {
    action(episodes.map(toEpisodeRef)).catch((error: unknown) =>
      console.error("Could not carry out the action on the ticked episodes.", error),
    );
    onActionAsked();
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm whitespace-nowrap text-muted-foreground">
        {describeTicked(tickedEpisodes)}
      </span>
      <Button
        size="sm"
        disabled={tickedEpisodes.length === 0}
        onClick={() => run(downloadEpisodes, [...tickedEpisodes])}
      >
        <Download />
        Download
      </Button>
      <Button
        variant="secondary"
        size="sm"
        disabled={shownEpisodes.length === 0}
        onClick={() => run(hideEpisodes, shownEpisodes)}
      >
        <EyeOff />
        Hide
      </Button>
      {hiddenEpisodes.length > 0 && (
        <Button
          variant="secondary"
          size="sm"
          className="animate-in duration-standard fade-in"
          onClick={() => run(unhideEpisodes, hiddenEpisodes)}
        >
          <Undo2 />
          Unhide
        </Button>
      )}
    </div>
  );
}

function toEpisodeRef(episode: ChannelEpisode): EpisodeRef {
  return { channelId: episode.channelId, episodeKey: episode.key };
}

/**
 * Writes how many episodes are ticked and how much they take, e.g. "3 ticked, about 210 MB" (and "2 of
 * unknown size" where some sizes can't be estimated).
 */
function describeTicked(tickedEpisodes: readonly ChannelEpisode[]): string {
  if (tickedEpisodes.length === 0) {
    return "None ticked";
  }
  const knownSizes = tickedEpisodes.flatMap((episode) => episode.estimatedSizeBytes ?? []);
  const unknownSizeCount = tickedEpisodes.length - knownSizes.length;
  if (knownSizes.length === 0) {
    return `${tickedEpisodes.length} ticked, size unknown`;
  }
  const totalBytes = knownSizes.reduce((sum, sizeBytes) => sum + sizeBytes, 0);
  const unknownPart = unknownSizeCount > 0 ? ` and ${unknownSizeCount} of unknown size` : "";
  return `${tickedEpisodes.length} ticked, about ${formatSize(totalBytes)}${unknownPart}`;
}
