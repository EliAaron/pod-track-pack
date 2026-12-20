/** Returns the value if it is a non-empty string; throws otherwise. Used to check arguments received over IPC. */
export function requireNonEmptyString(value: unknown, argumentName: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError(`IPC argument "${argumentName}" must be a non-empty string.`);
  }
  return value;
}
