import { useState } from "react";
import { Input } from "@/components/ui/input";

/** What separates the words in the box. */
const TERM_SEPARATOR = ",";

/** Props of `TermsInput`. */
interface TermsInputProps {
  /** Accessible name of the box, e.g. "Titles with any of". */
  label: string;
  terms: readonly string[];
  onChange: (terms: string[]) => void;
  placeholder?: string;
  className?: string;
}

/**
 * A box for a list of words or phrases, separated by commas. What is typed stays as typed (also a comma
 * just typed); the list is what the text says at each moment. Text of any language goes in its own
 * direction.
 */
export function TermsInput({ label, terms, onChange, placeholder, className }: TermsInputProps) {
  const [text, setText] = useState(() => formatTerms(terms));
  const [knownTerms, setKnownTerms] = useState(terms);
  // A list changed from outside replaces the text, unless the text already says it
  if (knownTerms !== terms) {
    setKnownTerms(terms);
    if (!areSameTerms(parseTerms(text), terms)) {
      setText(formatTerms(terms));
    }
  }

  return (
    <Input
      dir="auto"
      aria-label={label}
      value={text}
      placeholder={placeholder}
      onChange={(event) => {
        setText(event.target.value);
        onChange(parseTerms(event.target.value));
      }}
      className={className}
    />
  );
}

function formatTerms(terms: readonly string[]): string {
  return terms.join(`${TERM_SEPARATOR} `);
}

/** Reads the words of a text: its parts between commas, without the empty ones. */
function parseTerms(text: string): string[] {
  return text
    .split(TERM_SEPARATOR)
    .map((term) => term.trim())
    .filter((term) => term.length > 0);
}

function areSameTerms(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((term, index) => term === second[index]);
}
