import { WandSparkles } from "lucide-react";
import type { OrganizingProgress } from "@shared/player/player";
import { Button } from "@/components/ui/button";
import { formatCount } from "@/format/formats";

/** Props of `OrganizeFilesButton`. */
interface OrganizeFilesButtonProps {
  /** How many files Organize changes (see `PlayerFile.plannedChanges`). */
  fileCount: number;
  /** True from the press until the organizing has ended. */
  isOrganizing: boolean;
  /** How far the organizing is; null while it hasn't begun or has ended. */
  progress: OrganizingProgress | null;
  /** True while the files can't be organized: files are being sent to the player. */
  isBlocked: boolean;
  onOrganize: () => void;
}

/**
 * The button that makes the planned changes of the player's files, so its folders and file names match
 * the files' tags. It says how many files it changes, and how far it is while it runs; it can be pressed
 * while there are some to change and nothing else is under way.
 */
export function OrganizeFilesButton({
  fileCount,
  isOrganizing,
  progress,
  isBlocked,
  onOrganize,
}: OrganizeFilesButtonProps) {
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={fileCount === 0 || isOrganizing || isBlocked}
      onClick={onOrganize}
    >
      <WandSparkles />
      {describeButton(fileCount, isOrganizing, progress)}
    </Button>
  );
}

/** Returns what the button says, e.g. "Organize 3 files" or "Organizing 2 of 3…". */
function describeButton(
  fileCount: number,
  isOrganizing: boolean,
  progress: OrganizingProgress | null,
): string {
  if (progress !== null) {
    const currentNumber = Math.min(progress.organizedCount + 1, progress.totalCount);
    return `Organizing ${currentNumber} of ${progress.totalCount}…`;
  }
  if (isOrganizing) {
    return "Organizing…";
  }
  return fileCount === 0 ? "Organize" : `Organize ${formatCount(fileCount, "file")}`;
}
