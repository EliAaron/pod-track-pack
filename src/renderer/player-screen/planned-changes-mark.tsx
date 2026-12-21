import { WandSparkles } from "lucide-react";
import type { PlannedFileChanges, PlayerFile } from "@shared/player/player";
import { WithTooltip } from "@/components/with-tooltip";
import { isolateDirection } from "@/format/text-direction";

/** Props of `PlannedChangesMark`. */
interface PlannedChangesMarkProps {
  file: PlayerFile;
  /** What Organize changes in the file. */
  changes: PlannedFileChanges;
}

/** A quiet mark on a file that Organize would change; its tooltip says what is to change. */
export function PlannedChangesMark({ file, changes }: PlannedChangesMarkProps) {
  return (
    <WithTooltip text={describePlannedChanges(file, changes)}>
      <span className="shrink-0 animate-in text-amber-300/80 duration-standard fade-in">
        <WandSparkles className="size-4" />
      </span>
    </WithTooltip>
  );
}

/** Writes what Organize changes in a file, one change a line, with how it is now. */
function describePlannedChanges(file: PlayerFile, changes: PlannedFileChanges): string {
  const lines = [
    changes.folderName !== null &&
      `Moves into the folder ${quote(changes.folderName)} (now ${describeFolder(file)}).`,
    changes.fileName !== null && `Is renamed ${quote(changes.fileName)}.`,
    changes.albumTag !== null && `Gets the album tag ${quote(changes.albumTag)}.`,
    changes.titleTag !== null &&
      `Gets the title ${quote(changes.titleTag)} (now ${file.titleTag === null ? "none" : quote(file.titleTag)}).`,
  ].filter((line) => line !== false);
  return ["Organize changes it:", ...lines].join("\n");
}

/** Writes where a file lies now, e.g. `in "Other"`, or "directly in the player's folder". */
function describeFolder(file: PlayerFile): string {
  const folderPath = file.relativePath
    .slice(0, file.relativePath.length - file.name.length)
    .replace(/[\\/]+$/, "");
  return folderPath === "" ? "directly in the player's folder" : `in ${quote(folderPath)}`;
}

/** Puts a name in quotes, kept apart from the text around it (it may be Hebrew). */
function quote(text: string): string {
  return `"${isolateDirection(text)}"`;
}
