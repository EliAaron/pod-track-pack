import { useState } from "react";
import { Input } from "@/components/ui/input";

/** Props of `OptionalNumberInput`. */
interface OptionalNumberInputProps {
  /** The number; null while the box is empty. */
  value: number | null;
  onChange: (value: number | null) => void;
  /** The smallest number the box takes. */
  minimum: number;
  /** Shown while the box is empty: what leaving it empty means, e.g. "Always". */
  placeholder?: string;
  className?: string;
}

/**
 * A box for a whole number that may be left empty. What is typed stays as typed; anything that is not a
 * whole number of at least the minimum counts as empty and shows as not valid.
 */
export function OptionalNumberInput({
  value,
  onChange,
  minimum,
  placeholder,
  className,
}: OptionalNumberInputProps) {
  const [text, setText] = useState(() => formatNumber(value));
  const [knownValue, setKnownValue] = useState(value);
  // A value changed from outside replaces the text, unless the text already says it
  if (knownValue !== value) {
    setKnownValue(value);
    if (parseNumber(text, minimum) !== value) {
      setText(formatNumber(value));
    }
  }
  const isValid = text.trim() === "" || parseNumber(text, minimum) !== null;

  return (
    <Input
      inputMode="numeric"
      value={text}
      placeholder={placeholder}
      aria-invalid={!isValid}
      onChange={(event) => {
        setText(event.target.value);
        onChange(parseNumber(event.target.value, minimum));
      }}
      className={className}
    />
  );
}

function formatNumber(value: number | null): string {
  return value === null ? "" : String(value);
}

/** Reads a whole number of at least the minimum; null for anything else. */
function parseNumber(text: string, minimum: number): number | null {
  const trimmedText = text.trim();
  if (!/^\d+$/.test(trimmedText)) {
    return null;
  }
  const number = Number(trimmedText);
  return number >= minimum ? number : null;
}
