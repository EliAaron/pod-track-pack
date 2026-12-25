import { WithTooltip } from "@/components/with-tooltip";

/** Props of `CutOffText`. */
interface CutOffTextProps {
  text: string;
  /** "auto": in the text's own direction (Hebrew right to left). "ltr": as a file's name reads. */
  direction: "auto" | "ltr";
}

/** A text in one line, cut off with "…" where it doesn't fit, and in full on hover then. */
export function CutOffText({ text, direction }: CutOffTextProps) {
  return (
    <WithTooltip text={text} isShownOnlyWhenCutOff>
      <span dir={direction} className="block truncate">
        {text}
      </span>
    </WithTooltip>
  );
}
