import type { ReactNode } from "react";
import { cn } from "cn";

/** Props of `KeptPanel`. */
interface KeptPanelProps {
  /** Whether this panel is the one shown (it fades in when it becomes it). */
  isShown: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * One of several panels sharing a place (e.g. screens or tabs), of which one shows at a time. The hidden
 * ones stay built, so they keep their state and come back quickly: the browser doesn't draw them, but
 * keeps their layout ("content-visibility: hidden"), and their controls can't take the focus meanwhile.
 * A hidden panel that scrolls doesn't draw its scroll bar either ("visibility: hidden"; it keeps its
 * scroll position), which would otherwise show through the panel shown above it.
 * Give the panels' common container `relative` (each panel fills it).
 */
export function KeptPanel({ isShown, className, children }: KeptPanelProps) {
  return (
    <div
      className={cn(
        "absolute inset-0",
        // Above the hidden panels, which share its place
        isShown
          ? "z-10 animate-in duration-standard fade-in"
          : "invisible [content-visibility:hidden]",
        className,
      )}
    >
      {children}
    </div>
  );
}
