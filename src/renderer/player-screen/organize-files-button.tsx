import { FolderInput } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCount } from "@/format/formats";

/** Props of `OrganizeFilesButton`. */
interface OrganizeFilesButtonProps {
  /** How many files lie outside their album's folder: what the button moves. */
  misplacedCount: number;
  /** True while files are being moved. */
  isOrganizing: boolean;
  onOrganize: () => void;
}

/**
 * The button that moves each file outside its album's folder into it, so the player's folders match the
 * album tags. It says how many files it moves, and can be pressed while there are some and nothing is
 * being moved.
 */
export function OrganizeFilesButton({
  misplacedCount,
  isOrganizing,
  onOrganize,
}: OrganizeFilesButtonProps) {
  const label = isOrganizing
    ? "Organizing…"
    : misplacedCount === 0
      ? "Organize"
      : `Organize ${formatCount(misplacedCount, "file")}`;
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={misplacedCount === 0 || isOrganizing}
      onClick={onOrganize}
    >
      <FolderInput />
      {label}
    </Button>
  );
}
