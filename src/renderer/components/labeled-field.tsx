import type { ReactNode } from "react";
import { cn } from "cn";

/** Props of `LabeledField`. */
interface LabeledFieldProps {
  /** The field's name, e.g. "Name". */
  label: string;
  /** A short explanation under the field. */
  note?: string;
  className?: string;
  /** The field itself: one text box. */
  children: ReactNode;
}

/** A text box with its name above it and an optional note below; a click on the name goes to the box. */
export function LabeledField({ label, note, className, children }: LabeledFieldProps) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span className="text-muted-foreground">{label}</span>
      {children}
      {note && <span className="text-xs text-muted-foreground">{note}</span>}
    </label>
  );
}
