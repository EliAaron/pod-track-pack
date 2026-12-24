import { WandSparkles } from "lucide-react";
import type { PlannedFileChanges, Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import { isolateDirection } from "@shared/text/text-direction";
import { WithTooltip } from "@/components/with-tooltip";

/** Props of `PlannedChangesMark`. */
interface PlannedChangesMarkProps {
  file: Mp3LibraryFile;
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
function describePlannedChanges(file: Mp3LibraryFile, changes: PlannedFileChanges): string {
  const lines = [
    changes.folderName !== null &&
      `Folder: ${quote(changes.folderName)} (now ${describeFolder(file)})`,
    changes.fileName !== null && `File name: ${quote(changes.fileName)}`,
    changes.albumTag !== null && `Album tag: ${quote(changes.albumTag)}`,
    changes.titleTag !== null &&
      `Title tag: ${quote(changes.titleTag)} (now ${file.titleTag === null ? "none" : quote(file.titleTag)})`,
  ].filter((line) => line !== false);
  return ["Organize will change:", ...lines].join("\n");
}

/** Writes where a file lies now, e.g. `"Other"`, or "none" directly in the MP3 library's folder. */
function describeFolder(file: Mp3LibraryFile): string {
  const folderPath = file.relativePath
    .slice(0, file.relativePath.length - file.name.length)
    .replace(/[\\/]+$/, "");
  return folderPath === "" ? "none" : quote(folderPath);
}

/** Puts a name in quotes, kept apart from the text around it (it may be Hebrew). */
function quote(text: string): string {
  return `"${isolateDirection(text)}"`;
}
