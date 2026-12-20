import { useMemo, useState } from "react";
import type { ChannelEpisode } from "@shared/episodes/channel-episode";
import { DataTable } from "@/components/data-table/data-table";
import {
  createTableLayout,
  defineTableLayoutsSection,
  useTableLayout,
} from "@/components/data-table/table-layout";
import { useDataTable } from "@/components/data-table/use-data-table";
import type { GrowingListEnd } from "@/components/growing-list-end";
import type { ClickModifiers } from "@/components/list-input";
import { useStableCallback } from "@/hooks/use-stable-callback";
import type { TickedKeys } from "@/state/ticked-keys";
import { CHANNEL_EPISODE_COLUMNS, CHANNEL_EPISODES_FITTING } from "./channel-episode-columns";
import { EpisodeTickActionsContext, EpisodeTickCountsContext } from "./episode-ticks-context";

/** The remembered column widths of the table. */
const CHANNEL_PAGE_TABLE_LAYOUTS = defineTableLayoutsSection("channelPageTables", {
  episodes: createTableLayout("date", true),
});

/** A click with neither Ctrl nor Shift held. */
const NO_KEYS: ClickModifiers = { ctrlKey: false, shiftKey: false };

/** Props of `ChannelEpisodesTable`. */
interface ChannelEpisodesTableProps {
  /** The episodes to show, newest first; the same list between redraws unless it changes. */
  episodes: readonly ChannelEpisode[];
  /** Which of them are ticked, by episode key. */
  ticks: TickedKeys;
  /** How the list goes on as it is scrolled to its end. */
  growingEnd: GrowingListEnd;
}

/**
 * A channel's episodes as a table: a tick box, title, date, length, estimated size, state, and sources.
 * A click on a row ticks it (with Shift: every row from the last clicked one to it), and Ctrl+A ticks all.
 */
export function ChannelEpisodesTable({ episodes, ticks, growingEnd }: ChannelEpisodesTableProps) {
  const layout = useTableLayout(CHANNEL_PAGE_TABLE_LAYOUTS, "episodes");
  const table = useDataTable({
    rows: episodes,
    columns: CHANNEL_EPISODE_COLUMNS,
    getRowId: getEpisodeKey,
    layout,
    isSortable: false,
  });
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const episodeKeys = useMemo(() => episodes.map(getEpisodeKey), [episodes]);

  const handleRowClick = useStableCallback((episodeKey: string, modifiers: ClickModifiers) => {
    const rangeKeys = modifiers.shiftKey ? findKeysBetween(episodeKeys, activeKey, episodeKey) : [];
    if (rangeKeys.length > 0) {
      ticks.setTicked(rangeKeys, true);
    } else {
      ticks.toggleTicked(episodeKey);
    }
    setActiveKey(episodeKey);
  });
  const setAllTicked = useStableCallback((isTicked: boolean) =>
    ticks.setTicked(episodeKeys, isTicked),
  );
  const toggleTicked = useStableCallback((episodeKey: string) =>
    handleRowClick(episodeKey, NO_KEYS),
  );
  const tickActions = useMemo(() => ({ toggleTicked, setAllTicked }), [toggleTicked, setAllTicked]);
  const tickCounts = useMemo(
    () => ({ tickedCount: ticks.tickedKeys.size, shownCount: episodes.length }),
    [ticks.tickedKeys, episodes],
  );

  return (
    <EpisodeTickActionsContext value={tickActions}>
      <EpisodeTickCountsContext value={tickCounts}>
        <DataTable
          table={table}
          fitting={CHANNEL_EPISODES_FITTING}
          isRowSelected={(episodeKey) => ticks.tickedKeys.has(episodeKey)}
          activeRowId={activeKey}
          onRowClick={handleRowClick}
          // The arrow keys move through the rows without ticking them
          onMoveToRow={setActiveKey}
          onSelectAll={() => setAllTicked(true)}
          growingEnd={growingEnd}
        />
      </EpisodeTickCountsContext>
    </EpisodeTickActionsContext>
  );
}

function getEpisodeKey(episode: ChannelEpisode): string {
  return episode.key;
}

/**
 * Returns the keys from one row to another (both included, in the list's order); none when either row is
 * not in the list.
 */
function findKeysBetween(
  keys: readonly string[],
  firstKey: string | null,
  secondKey: string,
): string[] {
  const firstIndex = firstKey === null ? -1 : keys.indexOf(firstKey);
  const secondIndex = keys.indexOf(secondKey);
  if (firstIndex < 0 || secondIndex < 0) {
    return [];
  }
  return keys.slice(Math.min(firstIndex, secondIndex), Math.max(firstIndex, secondIndex) + 1);
}
