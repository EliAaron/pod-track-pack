import { cn } from "cn";
import { WithTooltip } from "@/components/with-tooltip";
import type { SettingOption } from "@/settings/setting-options";

/** Props of `SegmentedChoice`. */
interface SegmentedChoiceProps<TValue extends string | number> {
  /** Accessible name of the group, e.g. "Session mode". */
  label: string;
  value: TValue;
  /** The choices; one with an icon shows it before its label, one with a description says it on hover. */
  options: readonly SettingOption<TValue>[];
  onChange: (value: TValue) => void;
  /** Smaller, as tall as a picker's search box (32 pixels instead of 36), e.g. in a small panel. */
  isCompact?: boolean;
  /**
   * Shows the options' icons alone, each label as its tooltip: for a row with little room. An option
   * without an icon keeps its label.
   */
  showsIconsOnly?: boolean;
}

/**
 * A row of joined buttons for picking one of a few options (like radio buttons drawn as a switch), each
 * with its icon, if it has one, before its label.
 */
export function SegmentedChoice<TValue extends string | number>({
  label,
  value,
  options,
  onChange,
  isCompact = false,
  showsIconsOnly = false,
}: SegmentedChoiceProps<TValue>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "flex shrink-0 rounded-lg bg-white/5",
        isCompact ? "gap-0.5 p-0.5" : "gap-1 p-1",
      )}
    >
      {options.map((option) => (
        <Segment
          key={String(option.value)}
          option={option}
          isChosen={option.value === value}
          onChoose={() => onChange(option.value)}
          isCompact={isCompact}
          showsIconOnly={showsIconsOnly && option.icon !== undefined}
        />
      ))}
    </div>
  );
}

/** Props of `Segment`. */
interface SegmentProps<TValue extends string | number> {
  option: SettingOption<TValue>;
  isChosen: boolean;
  onChoose: () => void;
  isCompact: boolean;
  /** True to show the option's icon alone, its label as a tooltip. */
  showsIconOnly: boolean;
}

/** One button of the row: the option's icon and label, lit while it is the chosen one. */
function Segment<TValue extends string | number>({
  option,
  isChosen,
  onChoose,
  isCompact,
  showsIconOnly,
}: SegmentProps<TValue>) {
  const Icon = option.icon;
  return (
    // The label where it doesn't show, else what the option does, where that is told
    <WithTooltip text={showsIconOnly ? option.label : option.description}>
      <button
        type="button"
        role="radio"
        aria-checked={isChosen}
        aria-label={showsIconOnly ? option.label : undefined}
        onClick={onChoose}
        className={cn(
          "flex items-center rounded-md transition-colors",
          isCompact ? "gap-1 px-2 py-1.5 text-xs" : "gap-1.5 px-3 py-1 text-sm",
          isChosen ? "bg-white/15 text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {Icon && <Icon className={isCompact ? "size-3.5" : "size-4"} />}
        {!showsIconOnly && option.label}
      </button>
    </WithTooltip>
  );
}
