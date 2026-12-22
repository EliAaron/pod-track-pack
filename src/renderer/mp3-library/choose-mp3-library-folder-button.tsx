import { FolderOpen } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useChooseMp3LibraryFolder } from "./use-choose-mp3-library-folder";

/** Props of `ChooseMp3LibraryFolderButton`. */
interface ChooseMp3LibraryFolderButtonProps {
  /** The button's text, e.g. "Choose…". */
  label: string;
  /** Where the button and its note stand in their column, e.g. "items-end". */
  className?: string;
}

/**
 * A button that lets the user choose the MP3 library's folder in a folder dialog. When the picked folder can't
 * be the MP3 library's, the reason shows under the button.
 */
export function ChooseMp3LibraryFolderButton({
  label,
  className,
}: ChooseMp3LibraryFolderButtonProps) {
  const { chooseFolder, isChoosing, failureReason } = useChooseMp3LibraryFolder();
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
