const NAME_COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/**
 * Orders names as Windows Explorer shows them: letters without regard to case, and numbers by their
 * value ("2" before "10"). For `Array.sort`.
 */
export function compareNames(firstName: string, secondName: string): number {
  return NAME_COLLATOR.compare(firstName, secondName);
}
