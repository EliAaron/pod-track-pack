import { TriangleAlert } from "lucide-react";
import { cn } from "cn";
import type { SyncChoices } from "@shared/mp3-library-sync/sync-plan";
import { SettingSwitch } from "@/components/setting-switch";
import { WithTooltip } from "@/components/with-tooltip";
import { SyncButton } from "./sync-button";
import { describeSyncShortage, describeSyncWork } from "./sync-descriptions";
import type { LibrarySync } from "./use-library-sync";

/** Props of `SyncSummaryRow`. */
interface SyncSummaryRowProps {
  sync: LibrarySync;
  choices: SyncChoices;
  /** Called with the choices that change. */
  onChoicesChange: (changes: Partial<SyncChoices>) => void;
}

/**
 * What a Sync would do now in numbers, with what is wrong about it, and at the right the switch that has it
 * delete files too and the button that runs it.
 */
export function SyncSummaryRow({ sync, choices, onChoicesChange }: SyncSummaryRowProps) {
  const shortage = describeSyncShortage(sync);
  // During a copying the room counts down along with what is still to be copied
  const isShortageShown = shortage !== "" && sync.transfer === null;
  return (
    <div className="flex min-h-8 shrink-0 items-center gap-4 text-sm">
      <SyncWorkNote sync={sync} />
      <span className="flex min-w-0 flex-1 items-center gap-4">
        {isShortageShown && <WarningNote text={`Not enough free space in ${shortage}`} />}
        {sync.failureReason !== null && <WarningNote text={sync.failureReason} />}
      </span>
      <span className="flex shrink-0 items-center gap-4">
        <span className="text-xs text-muted-foreground">
          <SettingSwitch
            label="Sync deletions"
            isOn={choices.areDeletionsSynced}
            onChange={(areDeletionsSynced) => onChoicesChange({ areDeletionsSynced })}
            tooltip="Deletes files that were deleted in the other library"
          />
        </span>
        <SyncButton sync={sync} choices={choices} />
      </span>
    </div>
  );
}

/** How many files the Sync copies and deletes, or why that can't be told; it fades in as that changes. */
function SyncWorkNote({ sync }: { sync: LibrarySync }) {
  const work = describeSyncWork(sync);
  const text = sync.unclearReason ?? (work === "" ? "Nothing to sync" : work);
  const isReading = sync.unclearReason !== null && sync.left.isConnected && sync.right.isConnected;
  return (
    <span
      // The numbers change in place; only another kind of note fades in
      key={sync.unclearReason ?? (work === "" ? "nothing" : "work")}
      className={cn(
        "shrink-0 animate-in tabular-nums duration-standard fade-in",
        // Reading takes a moment only, most times: the note shows when it takes longer
        isReading && "delay-[var(--motion-slow)] fill-mode-backwards",
        work === "" && "text-muted-foreground",
      )}
    >
      {text}
    </span>
  );
}

/** What is wrong, after a warning sign, in one line: cut off where it is longer (in full on hover then). */
function WarningNote({ text }: { text: string }) {
  return (
    <span
      role="alert"
      className="flex min-w-0 animate-in items-center gap-1.5 text-amber-300 duration-standard fade-in"
    >
      <TriangleAlert className="size-4 shrink-0" />
      <WithTooltip text={text} isShownOnlyWhenCutOff>
        <span className="truncate">{text}</span>
      </WithTooltip>
    </span>
  );
}
