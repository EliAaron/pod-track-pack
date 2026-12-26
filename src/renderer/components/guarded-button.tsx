import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { WithTooltip } from "@/components/with-tooltip";

/** Props of `GuardedButton`. */
interface GuardedButtonProps {
  /** What keeps the button from being pressed, in plain words; null when nothing does. */
  problem: string | null;
  onClick: () => void;
  /** "sm" beside other controls in a page; the size of a dialog's buttons when not given. */
  size?: "default" | "sm";
  /** The button's text, e.g. "Save". */
  children: ReactNode;
}

/** A main button; while something keeps it from being pressed, it says what on hover. */
export function GuardedButton({
  problem,
  onClick,
  size = "default",
  children,
}: GuardedButtonProps) {
  return (
    <WithTooltip text={problem ?? undefined} side="top">
      {/* The wrapper takes the mouse while the button itself is disabled */}
      <span>
        <Button size={size} disabled={problem !== null} onClick={onClick}>
          {children}
        </Button>
      </span>
    </WithTooltip>
  );
}
