import { Checkbox } from "@/components/ui/checkbox";

/** Props of `TickAllCheckbox`. */
interface TickAllCheckboxProps {
  /** What the box ticks, e.g. "All 12 new episodes": shown beside it, or only its accessible name. */
  label: string;
  /** False hides the label (e.g. in a table's header, where the column is the box's own). */
  showsLabel?: boolean;
  tickedCount: number;
  totalCount: number;
  /** Called with true to tick every entry, false to untick them. */
  onChange: (isTicked: boolean) => void;
}

/**
 * A tick box for a whole list: ticked while every entry is, half-ticked while some are. A click ticks
 * every entry, or unticks them all when all are ticked.
 */
export function TickAllCheckbox({
  label,
  showsLabel = true,
  tickedCount,
  totalCount,
  onChange,
}: TickAllCheckboxProps) {
  const isAllTicked = totalCount > 0 && tickedCount === totalCount;
  const checkedState = isAllTicked || (tickedCount > 0 && "indeterminate");
  const box = (
    <Checkbox
      checked={checkedState}
      disabled={totalCount === 0}
      aria-label={showsLabel ? undefined : label}
      onCheckedChange={() => onChange(!isAllTicked)}
    />
  );
  if (!showsLabel) {
    return box;
  }
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap has-disabled:cursor-default has-disabled:opacity-50">
      {box}
      {label}
    </label>
  );
}
