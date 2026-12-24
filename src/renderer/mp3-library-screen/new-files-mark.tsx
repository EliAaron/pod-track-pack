import { WithTooltip } from "@/components/with-tooltip";
import { formatCount } from "@/format/formats";

/** Props of `NewFilesMark`. */
interface NewFilesMarkProps {
  /** How many new files an album's heading stands for; not given on a file's own row. */
  count?: number;
}

/**
 * A small green mark on what the last sending brought to the MP3 library: "New" on a file's row, and how
 * many of an album's files are new on its heading (e.g. "2 new").
 */
export function NewFilesMark({ count }: NewFilesMarkProps) {
  return (
    <WithTooltip
      text={
        count === undefined
          ? "From the last sending"
          : `${formatCount(count, "file")} from the last sending`
      }
    >
      <span className="shrink-0 animate-in rounded-full bg-emerald-400/15 px-2 py-0.5 text-xs font-normal text-emerald-200 tabular-nums duration-standard fade-in">
        {count === undefined ? "New" : `${count} new`}
      </span>
    </WithTooltip>
  );
}
