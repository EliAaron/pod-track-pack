import {
  changeChosenLibraryIds,
  keepKnownLibraryIds,
} from "@shared/mp3-library/library-destinations";
import { SettingCheckbox } from "@/components/setting-checkbox";
import { WithTooltip } from "@/components/with-tooltip";
import { useDestinationMp3Libraries } from "./mp3-library-status";

/** Props of `SendToChoice`. */
interface SendToChoiceProps {
  /** The ids of the ticked MP3 libraries; none counts as the first one. */
  chosenLibraryIds: readonly string[];
  onChange: (chosenLibraryIds: string[]) => void;
}

/**
 * Which MP3 libraries files go to: a tick box for each. The last ticked one stays ticked, as files always
 * go somewhere. With a single library there is nothing to choose, and nothing shows.
 */
export function SendToChoice({ chosenLibraryIds, onChange }: SendToChoiceProps) {
  const libraries = useDestinationMp3Libraries();
  if (libraries.length < 2) {
    return null;
  }
  const libraryIds = libraries.map(({ id }) => id);
  const tickedIds = keepKnownLibraryIds(chosenLibraryIds, libraryIds);
  return (
    <div role="group" aria-label="Send to" className="flex flex-col gap-2">
      <span className="text-muted-foreground">Send to</span>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {libraries.map(({ id, name }) => {
          const isTicked = tickedIds.includes(id);
          const isLastTicked = isTicked && tickedIds.length === 1;
          return (
            <WithTooltip key={id} text={isLastTicked ? "At least one library" : undefined}>
              {/* The wrapper takes the mouse while the box itself is disabled */}
              <span>
                <SettingCheckbox
                  label={<bdi>{name}</bdi>}
                  isChecked={isTicked}
                  isDisabled={isLastTicked}
                  onChange={(isChosen) =>
                    onChange(
                      changeChosenLibraryIds(tickedIds, { libraryId: id, isChosen }, libraryIds),
                    )
                  }
                />
              </span>
            </WithTooltip>
          );
        })}
      </div>
    </div>
  );
}
