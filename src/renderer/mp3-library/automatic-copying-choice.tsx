import type { AutomaticCopying } from "@shared/mp3-library/mp3-library";
import { OptionSelect } from "@/components/option-select";
import { SettingSwitch } from "@/components/setting-switch";
import { useDestinationMp3Libraries } from "./mp3-library-status";

/** Props of `AutomaticCopyingChoice`. */
interface AutomaticCopyingChoiceProps {
  automaticCopying: AutomaticCopying;
  onChange: (automaticCopying: AutomaticCopying) => void;
}

/**
 * Whether an MP3 library's new files are copied to another one by themselves, and to which: a switch, and
 * where files can be sent to several, a list of them. Until one is chosen, it is the first.
 */
export function AutomaticCopyingChoice({
  automaticCopying: { isOn, targetLibraryId },
  onChange,
}: AutomaticCopyingChoiceProps) {
  const libraries = useDestinationMp3Libraries();
  const target = libraries.find(({ id }) => id === targetLibraryId) ?? libraries[0];
  if (target === undefined) {
    return null;
  }
  const hasChoice = libraries.length > 1;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
      <SettingSwitch
        label={
          <span className="flex items-baseline gap-1">
            Copy automatically to{" "}
            {!hasChoice && <bdi className="max-w-40 truncate">{target.name}</bdi>}
          </span>
        }
        isOn={isOn}
        onChange={(isNowOn) => onChange({ isOn: isNowOn, targetLibraryId: target.id })}
        tooltip="New files, whenever both libraries are connected"
      />
      {hasChoice && (
        <OptionSelect
          label="Library to copy to"
          value={target.id}
          options={libraries.map(({ id, name }) => ({ value: id, label: name }))}
          onChange={(chosenId) => onChange({ isOn, targetLibraryId: chosenId })}
          size="sm"
        />
      )}
    </span>
  );
}
