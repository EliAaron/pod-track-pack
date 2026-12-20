import { createContext, useContext } from "react";

/** What the table's tick boxes do; the same functions between redraws, so the rows aren't drawn again. */
interface EpisodeTickActions {
  toggleTicked: (episodeKey: string) => void;
  setAllTicked: (isTicked: boolean) => void;
}

/** How many of the table's rows are ticked, for the box in its header. */
interface EpisodeTickCounts {
  tickedCount: number;
  shownCount: number;
}

/** The tick boxes' actions, given around the episodes table to the boxes in its cells and header. */
export const EpisodeTickActionsContext = createContext<EpisodeTickActions>({
  toggleTicked: () => {},
  setAllTicked: () => {},
});

/** The tick counts, given around the episodes table to the box in its header. */
export const EpisodeTickCountsContext = createContext<EpisodeTickCounts>({
  tickedCount: 0,
  shownCount: 0,
});

/** Returns what the tick boxes of the episodes table they are drawn in do. */
export function useEpisodeTickActions(): EpisodeTickActions {
  return useContext(EpisodeTickActionsContext);
}

/** Returns how many rows of the episodes table are ticked, and how many it shows. */
export function useEpisodeTickCounts(): EpisodeTickCounts {
  return useContext(EpisodeTickCountsContext);
}
