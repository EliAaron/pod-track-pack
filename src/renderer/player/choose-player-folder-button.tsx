import { FolderOpen } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useChoosePlayerFolder } from "./use-choose-player-folder";

/** Props of `ChoosePlayerFolderButton`. */
interface ChoosePlayerFolderButtonProps {
  /** The button's text, e.g. "Choose…". */
  label: string;
  /** Where the button and its note stand in their column, e.g. "items-end". */
  className?: string;
}

/**
 * A button that lets the user choose the player's folder in a folder dialog. When the picked folder can't
 * be the player's, the reason shows under the button.
 */
export function ChoosePlayerFolderButton({ label, className }: ChoosePlayerFolderButtonProps) {
  const { chooseFolder, isChoosing, failureReason } = useChoosePlayerFolder();
  return (
    <div className={cn("flex flex-col items-start gap-1.5", className)}>
      <Button variant="outline" size="sm" disabled={isChoosing} onClick={chooseFolder}>
        <FolderOpen />
        {label}
      </Button>
      {failureReason && (
        <p
          role="alert"
          className="max-w-xs animate-in text-xs text-destructive duration-standard fade-in"
        >
          {failureReason}
        </p>
      )}
    </div>
  );
}
