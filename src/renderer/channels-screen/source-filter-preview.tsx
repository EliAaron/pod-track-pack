import { Check, X } from "lucide-react";
import { cn } from "cn";
import type { Channel, Source } from "@shared/channels/channel";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { passesLengthFilter, passesSourceFilters } from "@shared/episodes/episode-filters";
import { EpisodeDate, EpisodeLength, EpisodeTitle } from "@/episodes/episode-cells";
import { formatCount } from "@/format/formats";

/** Props of `SourceFilterPreview`. */
interface SourceFilterPreviewProps {
  /** The source as it is being edited. */
  source: Source;
  /** The channel as it is being edited (its length filter counts too). */
  channel: Channel;
  /** The source's latest episodes; undefined until they are read. */
  episodes: readonly ListedEpisode[] | undefined;
}

/**
 * Shows at once which of a source's latest episodes pass the filters being edited: how many do, then
 * every episode with a tick or a cross.
 */
export function SourceFilterPreview({ source, channel, episodes }: SourceFilterPreviewProps) {
  if (episodes === undefined) {
    return <p className="text-xs text-muted-foreground">Reading the source&apos;s episodes.</p>;
  }
  if (episodes.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        No episodes of this source are listed yet. They show here after its next check.
      </p>
    );
  }
  const triedEpisodes = episodes.map((episode) => ({
    episode,
    passes:
      passesSourceFilters(episode, source) && passesLengthFilter(episode.lengthSeconds, channel),
  }));
  const passingCount = triedEpisodes.filter(({ passes }) => passes).length;

  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs text-muted-foreground">
        {passingCount} of its latest {formatCount(episodes.length, "episode")} pass
        {passingCount === 1 ? "es" : ""} the filters.
      </p>
      <ul className="max-h-52 overflow-y-auto rounded-md border border-white/10">
        {triedEpisodes.map(({ episode, passes }) => (
          <TriedEpisodeRow key={episode.id} episode={episode} passes={passes} />
        ))}
      </ul>
    </div>
  );
}

/** Props of `TriedEpisodeRow`. */
interface TriedEpisodeRowProps {
  episode: ListedEpisode;
  passes: boolean;
}

/** One episode with a tick (it passes) or a cross (it is left out, and shows dimmed). */
function TriedEpisodeRow({ episode, passes }: TriedEpisodeRowProps) {
  const Sign = passes ? Check : X;
  return (
    <li
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 border-t border-white/5 px-2 py-1 transition-opacity first:border-t-0",
        !passes && "opacity-45",
      )}
    >
      <Sign className={cn("size-3.5", passes ? "text-emerald-400" : "text-muted-foreground")} />
      <EpisodeTitle title={episode.title} />
      <EpisodeDate
        publishedAt={episode.publishedAt}
        isApproximate={episode.isPublishedAtApproximate}
      />
      <EpisodeLength lengthSeconds={episode.lengthSeconds} />
    </li>
  );
}
