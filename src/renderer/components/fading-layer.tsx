import type { ReactNode } from "react";
import { cn } from "cn";

/** Props of `FadingLayer`. */
interface FadingLayerProps {
  isShown: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * A row of parts that shares its place in a grid with others of its kind, of which one shows at a time: they
 * fade into each other, and only the shown one can be used. The place is as large as the largest of them, so
 * nothing around it moves.
 */
export function FadingLayer({ isShown, className, children }: FadingLayerProps) {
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
