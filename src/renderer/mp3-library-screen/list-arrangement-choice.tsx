import { SegmentedChoice } from "@/components/segmented-choice";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { LIST_ARRANGEMENT_OPTIONS, LIST_ARRANGEMENT_SETTINGS } from "./list-arrangement";

/** The switch between the lists' arrangements: stacked, or side by side. */
export function ListArrangementChoice() {
  const { values, updateValues } = usePersistentSettingsSection(LIST_ARRANGEMENT_SETTINGS);
  return (
    <SegmentedChoice
      label="View"
      value={values.arrangement}
      options={LIST_ARRANGEMENT_OPTIONS}
      onChange={(arrangement) => updateValues(() => ({ arrangement }))}
      isCompact
      showsIconsOnly
    />
  );
}
