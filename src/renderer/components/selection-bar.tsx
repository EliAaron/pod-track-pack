import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "cn";
import { IconButton } from "@/components/icon-button";
import { useLastPresent } from "@/hooks/use-last-present";

/** Props of `SelectionBar`. */
interface SelectionBarProps {
  /** How many entries are ticked; the bar shows while any is. */
  selectedCount: number;
  /** Called to untick every entry. */
  onClear: () => void;
  /** The buttons that act on the ticked entries. */
  children: ReactNode;
}

/**
 * A bar with what can be done with a list's ticked entries: how many they are, the buttons that act on
 * them, and one that unticks them all. It opens smoothly while something is ticked, and closes after.
 */
export function SelectionBar({ selectedCount, onClear, children }: SelectionBarProps) {
  const isOpen = selectedCount > 0;
  // The count stays as it was while the bar closes
  const shownCount = useLastPresent(isOpen ? selectedCount : null);
  return (
    <div
      inert={!isOpen}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-standard",
        isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0",
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="flex items-center gap-1 border-b border-white/10 bg-sky-300/10 py-1 pr-2 pl-3 text-sm">
          <span className="mr-2 whitespace-nowrap tabular-nums">{shownCount ?? 0} selected</span>
          {children}
          <span className="ml-auto">
            <IconButton label="Clear selection" size="small" onClick={onClear}>
              <X />
            </IconButton>
          </span>
        </div>
      </div>
    </div>
  );
}

/** Props of `SelectionBarButton`. */
interface SelectionBarButtonProps {
  /** The button's text, after its icon (given as its child). */
  label: string;
  onClick: () => void;
  /** For on/off buttons: true lights the button up. Leave out for plain buttons. */
  isPressed?: boolean;
  isDisabled?: boolean;
  /** The button's icon. */
  children: ReactNode;
}

/** A quiet button of a `SelectionBar`: an icon and a word or two; on/off buttons light up while on. */
export function SelectionBarButton({
  label,
  onClick,
  isPressed,
  isDisabled = false,
  children,
}: SelectionBarButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isPressed}
      disabled={isDisabled}
      onClick={onClick}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm whitespace-nowrap transition-[color,background-color,opacity] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-3.5",
        isPressed
          ? "bg-sky-300/15 text-sky-300 hover:bg-sky-300/25"
          : "text-muted-foreground hover:bg-white/10 hover:text-foreground",
      )}
    >
      {children}
      {label}
    </button>
  );
}
