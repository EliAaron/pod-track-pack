import { ArrowLeft, ArrowLeftRight, ArrowRight } from "lucide-react";
import {
  SYNC_DIRECTIONS,
  type SyncChoices,
  type SyncDirection,
  type SyncScope,
} from "@shared/mp3-library-sync/sync-plan";
import { isolateDirection } from "@shared/text/text-direction";
import { OptionSelect } from "@/components/option-select";
import { SegmentedChoice } from "@/components/segmented-choice";
import { useMp3LibraryIds, useMp3LibraryNames } from "@/mp3-library/mp3-library-status";
import type { OptionIcon, SettingOption } from "@/settings/setting-options";
import { describeSyncDirection } from "./sync-descriptions";
import { chooseSyncedLibrary, type SyncedPair } from "./synced-pair";

const DIRECTION_ICONS: Readonly<Record<SyncDirection, OptionIcon>> = {
  toRight: ArrowRight,
  both: ArrowLeftRight,
  toLeft: ArrowLeft,
};

const SCOPE_OPTIONS: readonly SettingOption<SyncScope>[] = [
  {
    value: "channelsInBoth",
    label: "Channels in both",
    description: "Channels that go to both libraries",
  },
  { value: "allFiles", label: "All files" },
];

/** Props of `SyncChoicesRow`. */
interface SyncChoicesRowProps {
  pair: SyncedPair;
  choices: SyncChoices;
  onPairChange: (pair: SyncedPair) => void;
  /** Called with the choices that change. */
  onChoicesChange: (changes: Partial<SyncChoices>) => void;
}

/**
 * What a Sync is about: its two MP3 libraries, with the direction changes go in between them, and which files
 * it covers. Choosing the other side's library has the two change places.
 */
export function SyncChoicesRow({
  pair,
  choices,
  onPairChange,
  onChoicesChange,
}: SyncChoicesRowProps) {
  const names = useMp3LibraryNames();
  const libraryOptions = useMp3LibraryIds().map((libraryId) => ({
    value: libraryId,
    label: names[libraryId] ?? "",
  }));
  const writeName = (libraryId: string) => isolateDirection(names[libraryId] ?? "");
  const directionOptions = SYNC_DIRECTIONS.map((direction) => ({
    value: direction,
    label: describeSyncDirection(direction, writeName(pair.left), writeName(pair.right)),
    icon: DIRECTION_ICONS[direction],
  }));
  const describeLibrarySelect = (side: keyof SyncedPair) => ({
    value: pair[side],
    options: libraryOptions,
    onChange: (libraryId: string) => onPairChange(chooseSyncedLibrary(pair, side, libraryId)),
    size: "sm" as const,
    className: "w-44",
  });
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2">
      <div className="flex items-center gap-2">
        <OptionSelect label="Library at the left" {...describeLibrarySelect("left")} />
        <SegmentedChoice
          label="Direction"
          value={choices.direction}
          options={directionOptions}
          onChange={(direction) => onChoicesChange({ direction })}
          isCompact
          showsIconsOnly
        />
        <OptionSelect label="Library at the right" {...describeLibrarySelect("right")} />
      </div>
      <SegmentedChoice
        label="Files to sync"
        value={choices.scope}
        options={SCOPE_OPTIONS}
        onChange={(scope) => onChoicesChange({ scope })}
        isCompact
      />
    </div>
  );
}
