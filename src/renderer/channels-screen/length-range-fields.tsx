import type { Channel } from "@shared/channels/channel";
import { OptionalNumberInput } from "@/components/optional-number-input";

/** The two limits of a length filter, as a channel and a source both keep them. */
type LengthLimits = Pick<Channel, "minimumLengthMinutes" | "maximumLengthMinutes">;

/** Props of `LengthRangeFields`. */
interface LengthRangeFieldsProps {
  /** What the limits apply to, e.g. "Length (minutes)". */
  label: string;
  limits: LengthLimits;
  /** A line under the fields that says what the limits do. */
  note: string;
  onChange: (changes: Partial<LengthLimits>) => void;
}

/** A length filter: the shortest and the longest episode taken, in minutes; either may be left empty. */
export function LengthRangeFields({ label, limits, note, onChange }: LengthRangeFieldsProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <OptionalNumberInput
          value={limits.minimumLengthMinutes}
          minimum={0}
          placeholder="From any"
          onChange={(minimumLengthMinutes) => onChange({ minimumLengthMinutes })}
        />
        <span className="text-muted-foreground">to</span>
        <OptionalNumberInput
          value={limits.maximumLengthMinutes}
          minimum={1}
          placeholder="Any"
          onChange={(maximumLengthMinutes) => onChange({ maximumLengthMinutes })}
        />
      </div>
      <span className="text-xs text-muted-foreground">{note}</span>
    </div>
  );
}
