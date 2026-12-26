import type { ReactNode } from "react";
import { cn } from "cn";

/** Props of `OpeningPart`. */
interface OpeningPartProps {
  isOpen: boolean;
  /** What the part shows; also while it closes. A gap before it belongs inside it. */
  children: ReactNode;
}

/**
 * A part of a row that comes and goes: it opens to the width of its content and closes smoothly, fading, so
 * what stands after it moves gently.
 */
export function OpeningPart({ isOpen, children }: OpeningPartProps) {
  return (
    <span
      aria-hidden={!isOpen}
      className={cn(
        "grid transition-[grid-template-columns,opacity] duration-standard",
        isOpen ? "grid-cols-[1fr] opacity-100" : "grid-cols-[0fr] opacity-0",
      )}
    >
      <span className="min-w-0 overflow-hidden">{children}</span>
    </span>
  );
}
