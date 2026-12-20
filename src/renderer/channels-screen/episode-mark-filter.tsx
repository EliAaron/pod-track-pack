import type { EpisodeMarkFilter } from "@shared/episodes/episodes-ipc";
import { SegmentedChoice } from "@/components/segmented-choice";

/** The filters in the order they show, with their names. */
const MARK_FILTERS: readonly { value: EpisodeMarkFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "downloaded", label: "Downloaded" },
  { value: "hidden", label: "Hidden" },
  { value: "older", label: "Older" },
];

/** Props of `EpisodeMarkFilterChoice`. */
interface EpisodeMarkFilterChoiceProps {
  markFilter: EpisodeMarkFilter;
  /** How many episodes the channel has with each filter; undefined until they are known. */
  countsByMarkFilter: Readonly<Record<EpisodeMarkFilter, number>> | undefined;
  onChange: (markFilter: EpisodeMarkFilter) => void;
}

/**
 * Narrows a channel's list to the episodes with one mark (or shows all), each choice with its number of
 * episodes.
 */
export function EpisodeMarkFilterChoice({
  markFilter,
  countsByMarkFilter,
  onChange,
}: EpisodeMarkFilterChoiceProps) {
  const options = MARK_FILTERS.map(({ value, label }) => ({
    value,
    label: countsByMarkFilter ? `${label} ${countsByMarkFilter[value]}` : label,
  }));
  return (
    <SegmentedChoice
      label="Which episodes show"
      value={markFilter}
      options={options}
      onChange={onChange}
      isCompact
    />
  );
}
