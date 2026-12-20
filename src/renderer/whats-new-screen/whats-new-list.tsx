import { useMemo } from "react";
import type { WhatsNewGroup } from "@shared/episodes/episodes-ipc";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import { createEpisodeTickKey } from "@/episodes/episode-tick-key";
import { TickedEpisodesActions } from "@/episodes/ticked-episodes-actions";
import { formatCount } from "@/format/formats";
import { useTickedKeys } from "@/state/ticked-keys";
import { WhatsNewGroupSection } from "./whats-new-group-section";

/** Props of `WhatsNewList`. */
interface WhatsNewListProps {
  /** The channels that have new episodes, in the channels' order. */
  groups: readonly WhatsNewGroup[];
}

/**
 * The new episodes by channel, with their ticks: a row above them ticks all at once and holds Download
 * and Hide for what is ticked.
 */
export function WhatsNewList({ groups }: WhatsNewListProps) {
  const episodes = useMemo(() => groups.flatMap((group) => group.episodes), [groups]);
  const tickKeys = useMemo(() => episodes.map(createEpisodeTickKey), [episodes]);
  const { tickedKeys, setTicked, toggleTicked, clearTicked } = useTickedKeys(tickKeys);
  const tickedEpisodes = useMemo(
    () => episodes.filter((episode) => tickedKeys.has(createEpisodeTickKey(episode))),
    [episodes, tickedKeys],
  );

  return (
    <div className="@container flex min-h-0 flex-1 animate-in flex-col gap-3 duration-standard fade-in">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <TickAllCheckbox
          label={`All ${formatCount(episodes.length, "new episode")}`}
          tickedCount={tickedEpisodes.length}
          totalCount={episodes.length}
          onChange={(isTicked) => setTicked(tickKeys, isTicked)}
        />
        <TickedEpisodesActions tickedEpisodes={tickedEpisodes} onActionAsked={clearTicked} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
        {groups.map((group) => (
          <WhatsNewGroupSection
            key={group.channelId}
            group={group}
            tickedKeys={tickedKeys}
            onSetTicked={setTicked}
            onToggleTicked={toggleTicked}
          />
        ))}
      </div>
    </div>
  );
}
