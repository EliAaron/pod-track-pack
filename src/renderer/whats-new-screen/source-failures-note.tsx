import { TriangleAlert } from "lucide-react";
import type { SourceFailure } from "@shared/episodes/episodes-ipc";

/** Props of `SourceFailuresNote`. */
interface SourceFailuresNoteProps {
  failures: readonly SourceFailure[];
}

/**
 * Names the sources that couldn't be reached at the last check, each with the reason; nothing while
 * every source answered. The other sources' episodes still show.
 */
export function SourceFailuresNote({ failures }: SourceFailuresNoteProps) {
  if (failures.length === 0) {
    return null;
  }
  return (
    <div
      role="alert"
      className="flex max-h-28 shrink-0 animate-in gap-2.5 overflow-y-auto rounded-lg border border-amber-300/20 bg-amber-300/5 px-3 py-2 text-sm duration-standard fade-in"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-300" />
      <ul className="flex min-w-0 flex-col gap-1">
        {failures.map((failure) => (
          <li key={failure.sourceId}>
            <span dir="auto" className="text-foreground">
              {failure.channelName}
            </span>
            <span className="text-muted-foreground">
              {" - "}
              <span dir="auto">{failure.sourceName}</span>
              {": "}
              {failure.reason}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
