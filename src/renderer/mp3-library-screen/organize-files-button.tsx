import { WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCount } from "@/format/formats";

/** Props of `OrganizeFilesButton`. */
interface OrganizeFilesButtonProps {
  /** How many files Organize changes (see `Mp3LibraryFile.plannedChanges`). */
  fileCount: number;
  /** True from the press until the organizing has ended. */
  isOrganizing: boolean;
  /** True while the files can't be organized: files are being sent to the MP3 library. */
  isBlocked: boolean;
  onOrganize: () => void;
}

/**
 * The button that makes the planned changes of the MP3 library's files, so its folders and file names match
 * the files' tags. It says how many files it changes, and that it runs while it does (how far it is shows
 * in the panel above the list); it can be pressed while there are some to change and nothing else is
 * under way.
 */
export function OrganizeFilesButton({
  fileCount,
  isOrganizing,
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
      {describeButton(fileCount, isOrganizing)}
    </Button>
  );
}

/** Returns what the button says, e.g. "Organize 3 files" or "Organizing…". */
function describeButton(fileCount: number, isOrganizing: boolean): string {
  if (isOrganizing) {
    return "Organizing…";
  }
  return fileCount === 0 ? "Organize" : `Organize ${formatCount(fileCount, "file")}`;
}
