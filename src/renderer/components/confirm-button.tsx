import { useEffect, useState, type ReactNode } from "react";
import { cn } from "cn";
import { WithTooltip } from "@/components/with-tooltip";

/** How long the button waits for the confirming second click. */
const CONFIRMATION_WINDOW_MILLISECONDS = 3000;

/** Props of `ConfirmButton`. */
interface ConfirmButtonProps {
  /** What the button shows normally, e.g. a trash icon. */
  children: ReactNode;
  /** Text shown while waiting for the confirming click, e.g. "Remove?". */
  confirmationText: string;
  /** Accessible name of the button. */
  label: string;
  onConfirm: () => void;
  className?: string;
  /**
   * Keeps showing `children` (in red) while waiting, with the confirmation text as its tooltip, so the
   * button keeps its size (e.g. in a narrow table column).
   */
  isCompact?: boolean;
}

/**
 * A button for actions that can't be undone: the first click asks for confirmation, a second click
 * within a few seconds performs the action.
 */
export function ConfirmButton({
  children,
  confirmationText,
  label,
  onConfirm,
  className,
  isCompact = false,
}: ConfirmButtonProps) {
  const [isAwaitingConfirmation, setIsAwaitingConfirmation] = useState(false);

  // Return to normal if the second click doesn't come in time
  useEffect(() => {
    if (!isAwaitingConfirmation) {
      return undefined;
    }
    const timer = setTimeout(
      () => setIsAwaitingConfirmation(false),
      CONFIRMATION_WINDOW_MILLISECONDS,
    );
    return () => clearTimeout(timer);
  }, [isAwaitingConfirmation]);

  const handleClick = () => {
    if (isAwaitingConfirmation) {
      setIsAwaitingConfirmation(false);
      onConfirm();
    } else {
      setIsAwaitingConfirmation(true);
    }
  };

  return (
    <WithTooltip text={isAwaitingConfirmation ? confirmationText : label}>
      <button
        type="button"
        aria-label={isAwaitingConfirmation ? confirmationText : label}
        onClick={handleClick}
        className={cn(
          "inline-flex h-7 items-center justify-center rounded-md px-1.5 text-xs text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground",
          isAwaitingConfirmation && "bg-destructive/20 text-destructive hover:bg-destructive/30",
          className,
        )}
      >
        {isAwaitingConfirmation && !isCompact ? confirmationText : children}
      </button>
    </WithTooltip>
  );
}
