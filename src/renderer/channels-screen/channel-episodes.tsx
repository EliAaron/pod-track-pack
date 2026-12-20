import { useMemo, useState } from "react";
import { ListMusic } from "lucide-react";
import type { ChannelEpisode } from "@shared/episodes/channel-episode";
import type { EpisodeMarkFilter } from "@shared/episodes/episodes-ipc";
import { EmptyNote } from "@/components/empty-note";
import type { GrowingListEnd, PlaceholderFade } from "@/components/growing-list-end";
import { Button } from "@/components/ui/button";
import { TickedEpisodesActions } from "@/episodes/ticked-episodes-actions";
import { useTickedKeys } from "@/state/ticked-keys";
import { ChannelEpisodesTable } from "./channel-episodes-table";
import { EpisodeMarkFilterChoice } from "./episode-mark-filter";
import { useChannelEpisodes } from "./use-channel-episodes";

/** A list with no episodes, the same one on every redraw. */
const NO_EPISODES: readonly ChannelEpisode[] = [];

/** Rows of placeholders at the table's end while earlier episodes are asked for. */
const LOADING_OLDER_PLACEHOLDER_ROWS = 3;

/** The placeholders fade in as they come. */
const PLACEHOLDER_FADE: PlaceholderFade = {
  className: "animate-in fade-in duration-standard",
  style: {},
};

/** Props of `ChannelEpisodes`. */
interface ChannelEpisodesProps {
  channelId: string;
  /** True while the channel's sources are asked for their latest episodes. */
  isBeingChecked: boolean;
}

/**
 * Everything on a channel that passes its filters, newest first: a choice that narrows the list to one
 * mark, the buttons for the ticked episodes, and the table, which goes on to earlier episodes as it is
 * scrolled to its end.
 */
export function ChannelEpisodes({ channelId, isBeingChecked }: ChannelEpisodesProps) {
  const [markFilter, setMarkFilter] = useState<EpisodeMarkFilter>("all");
  const { page, isLoadingOlder, showMore, loadOlder } = useChannelEpisodes(channelId, markFilter);
  const episodes = page?.episodes ?? NO_EPISODES;
  const episodeKeys = useMemo(() => episodes.map((episode) => episode.key), [episodes]);
  const ticks = useTickedKeys(episodeKeys);
  const tickedEpisodes = useMemo(
    () => episodes.filter((episode) => ticks.tickedKeys.has(episode.key)),
    [episodes, ticks.tickedKeys],
  );
  const isReadToItsEnd = page !== null && episodes.length >= page.totalCount;
  const growingEnd: GrowingListEnd = {
    placeholderRows: isLoadingOlder ? LOADING_OLDER_PLACEHOLDER_ROWS : 0,
    placeholderFade: PLACEHOLDER_FADE,
    endNote: isReadToItsEnd && page.canLoadOlder && !isLoadingOlder && (
      <Button variant="ghost" size="xs" onClick={loadOlder}>
        Load earlier episodes
      </Button>
    ),
    onNearEnd: showMore,
    recheckKey: `${episodes.length}:${isReadToItsEnd}:${isLoadingOlder}`,
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <EpisodeMarkFilterChoice
          markFilter={markFilter}
          countsByMarkFilter={page?.countsByMarkFilter}
          onChange={setMarkFilter}
        />
        <TickedEpisodesActions tickedEpisodes={tickedEpisodes} onActionAsked={ticks.clearTicked} />
      </div>
      {page !== null && episodes.length === 0 && !page.canLoadOlder ? (
        <NoEpisodesNote markFilter={markFilter} isBeingChecked={isBeingChecked} />
      ) : (
        <ChannelEpisodesTable episodes={episodes} ticks={ticks} growingEnd={growingEnd} />
      )}
    </div>
  );
}

/** Props of `NoEpisodesNote`. */
interface NoEpisodesNoteProps {
  markFilter: EpisodeMarkFilter;
  isBeingChecked: boolean;
}

/** What shows in the table's place while the list has no episodes. */
function NoEpisodesNote({ markFilter, isBeingChecked }: NoEpisodesNoteProps) {
  if (isBeingChecked) {
    return (
      <EmptyNote icon={ListMusic} title="Asking the sources">
        The channel&apos;s episodes show here as soon as its sources answer.
      </EmptyNote>
    );
  }
  return (
    <EmptyNote icon={ListMusic} title="No episodes">
      {markFilter === "all"
        ? "Nothing on this channel's sources passes its filters."
        : "No episode of this channel has this mark."}
    </EmptyNote>
  );
}
