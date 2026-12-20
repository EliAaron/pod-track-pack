import { useIsListEntrySelected } from "@/components/list-entry-selection";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import { Checkbox } from "@/components/ui/checkbox";
import { useEpisodeTickActions, useEpisodeTickCounts } from "./episode-ticks-context";

/** The box in the episodes table's header: ticks every shown episode, or unticks them all. */
export function HeaderTickBox() {
  const { tickedCount, shownCount } = useEpisodeTickCounts();
  const { setAllTicked } = useEpisodeTickActions();
  return (
    <TickAllCheckbox
      label="All shown episodes"
      showsLabel={false}
      tickedCount={tickedCount}
      totalCount={shownCount}
      onChange={setAllTicked}
    />
  );
}

/** Props of `RowTickBox`. */
interface RowTickBoxProps {
  episodeKey: string;
}

/** The box of one row of the episodes table: ticked while its row is (a ticked row is a selected one). */
export function RowTickBox({ episodeKey }: RowTickBoxProps) {
  const isTicked = useIsListEntrySelected();
  const { toggleTicked } = useEpisodeTickActions();
  return <Checkbox checked={isTicked} onCheckedChange={() => toggleTicked(episodeKey)} />;
}
