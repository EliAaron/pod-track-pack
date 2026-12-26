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
  actions: ReactNode;
  /** What stands in the bar's place while nothing is ticked, e.g. the list's size and its own buttons. */
  children: ReactNode;
}

/**
 * A bar with what can be done with a list's ticked entries: how many they are, the buttons that act on
 * them, and one that unticks them all. It takes its children's place while something is ticked: the two
 * fade into each other, and nothing around them moves. In its row it has at least the width both need, so
 * what stands before it is what gives way.
 */
export function SelectionBar({ selectedCount, onClear, actions, children }: SelectionBarProps) {
  const isShown = selectedCount > 0;
  // The count stays as it was while the bar fades out
  const shownCount = useLastPresent(isShown ? selectedCount : null);
  return (
    <div className="grid flex-1 grid-cols-[minmax(min-content,1fr)] items-center">
      <FadingLayer isShown={!isShown} className="gap-3">
        {children}
      </FadingLayer>
      <FadingLayer isShown={isShown} className="gap-1 text-sm">
        {/* Wide enough for two digits: the buttons stay where they are from the ninth tick to the tenth */}
        <span className="min-w-18 whitespace-nowrap tabular-nums">{shownCount ?? 0} selected</span>
        {actions}
        <span className="ml-auto">
          <IconButton label="Clear selection" size="small" onClick={onClear}>
            <X />
          </IconButton>
        </span>
      </FadingLayer>
    </div>
  );
}

/** Props of `FadingLayer`. */
interface FadingLayerProps {
  isShown: boolean;
  className: string;
  children: ReactNode;
}

/** A row of parts that shares its place in a grid with others of its kind; only the shown one can be used. */
function FadingLayer({ isShown, className, children }: FadingLayerProps) {
  return (
    <div
      inert={!isShown}
      className={cn(
        "col-start-1 row-start-1 flex min-w-0 items-center transition-opacity duration-quick",
        !isShown && "opacity-0",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Props of `SelectionBarButton`. */
interface SelectionBarButtonProps {
  /** The button's text, after its icon (given as its child). */
  label: string;
  /** False shows the icon alone, with the text as its tooltip. */
  showsLabel?: boolean;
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
  showsLabel = true,
  onClick,
  isPressed,
  isDisabled = false,
  children,
}: SelectionBarButtonProps) {
  if (!showsLabel) {
    return (
      <IconButton label={label} isPressed={isPressed} isDisabled={isDisabled} onClick={onClick}>
        {children}
      </IconButton>
    );
  }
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
