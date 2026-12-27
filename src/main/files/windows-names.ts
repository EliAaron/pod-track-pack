// Names and relative paths as Windows takes them (its own rules, wherever the code runs).

/** Splits a path below a folder into its parts (Windows writes "\", "/" is taken too). */
export function splitRelativePath(relativePath: string): string[] {
  return relativePath.split(/[\\/]/).filter((part) => part !== "");
}

/** Returns true when two names (or paths) are the same to Windows, which doesn't tell letter case apart. */
export function isSameName(first: string, second: string): boolean {
  return toNameKey(first) === toNameKey(second);
}

/** Returns one text for all names (or paths) that are the same to Windows. */
export function toNameKey(name: string): string {
  return name.normalize("NFC").toLowerCase();
}
