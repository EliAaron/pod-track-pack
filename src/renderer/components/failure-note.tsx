import { TriangleAlert } from "lucide-react";

/** Why something the user asked for didn't work, in plain words, after a warning sign. */
export function FailureNote({ reason }: { reason: string }) {
  return (
    <span
      role="alert"
      className="flex animate-in items-center gap-1.5 text-amber-300 duration-standard fade-in"
    >
      <TriangleAlert className="size-4 shrink-0" />
      {reason}
    </span>
  );
}
