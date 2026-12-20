import { useRef, useState, type ReactElement } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { WINDOW_EDGE_PADDING } from "@/components/window-edge-padding";

/** Props of `WithTooltip`. */
interface WithTooltipProps {
  /** What the tooltip says (a line break starts a new line); nothing shows while it is empty. */
  text: string | undefined;
  /**
   * Shows the tooltip only while the element's text is cut off with "…" (e.g. a long title in a narrow
   * column), to show it in full.
   */
  isShownOnlyWhenCutOff?: boolean;
  /** The side it prefers: below the element unless changed; it moves to the other side when there's no room. */
  side?: "top" | "bottom" | "left" | "right";
  /**
   * The one element the tooltip belongs to (a button, a text). It must pass on a ref and the mouse and
   * focus events, as the page's elements and the app's components do.
   */
  children: ReactElement;
}

/**
 * Gives an element a tooltip in the app's own look, instead of the `title` attribute (which Windows draws
 * in its own style): it appears after half a second under the mouse (at once when moving on from another
 * tooltip) or when the element gets the keyboard focus, and goes when the mouse leaves, on a click, or on
 * Escape. It stays inside the window, on the side that has room.
 */
export function WithTooltip({
  text,
  isShownOnlyWhenCutOff = false,
  side = "bottom",
  children,
}: WithTooltipProps) {
  // Typed as the button a tooltip's trigger usually is; it is whatever element the tooltip belongs to
  // (only its sizes are read)
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  if (!text) {
    return children;
  }
  return (
    <Tooltip
      open={isOpen}
      onOpenChange={(open) =>
        setIsOpen(open && (!isShownOnlyWhenCutOff || isTextCutOff(triggerRef.current)))
      }
    >
      <TooltipTrigger asChild ref={triggerRef}>
        {children}
      </TooltipTrigger>
      <TooltipContent side={side} collisionPadding={WINDOW_EDGE_PADDING}>
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

/** True while an element's text doesn't fit in it (it ends with "…"). */
function isTextCutOff(element: HTMLElement | null): boolean {
  return element !== null && element.scrollWidth > element.clientWidth;
}
