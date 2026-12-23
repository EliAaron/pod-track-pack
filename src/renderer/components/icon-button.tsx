import type { ReactNode } from "react";
import { cn } from "cn";
import { WithTooltip } from "@/components/with-tooltip";

/** How large an icon button is: "small" fits beside the text of a list's row. */
export type IconButtonSize = "small" | "regular";

/** Props of `IconButton`. */
interface IconButtonProps {
  /** Tooltip and accessible name, e.g. "Remove this source". */
  label: string;
  onClick: () => void;
  /** For on/off buttons: true lights the button up. Leave out for plain buttons. */
  isPressed?: boolean;
  /** Dims the button and makes it unclickable (e.g. "Move up" on a list's first entry). */
  isDisabled?: boolean;
  /** Regular when not given. */
  size?: IconButtonSize;
  children: ReactNode;
}

/** A small square button showing only an icon; on/off buttons light up while on. */
export function IconButton({
  label,
  onClick,
  isPressed,
  isDisabled = false,
  size = "regular",
  children,
}: IconButtonProps) {
  return (
    <WithTooltip text={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={isPressed}
        disabled={isDisabled}
        onClick={onClick}
        className={cn(
          "flex shrink-0 items-center justify-center rounded-md transition-[color,background-color,opacity] disabled:pointer-events-none disabled:opacity-40",
          size === "small" ? "size-6 [&_svg]:size-3.5" : "size-8 [&_svg]:size-4",
          isPressed
            ? "bg-sky-300/15 text-sky-100 hover:bg-sky-300/25"
            : "text-muted-foreground hover:bg-white/10 hover:text-foreground",
        )}
      >
        {children}
      </button>
    </WithTooltip>
  );
}
