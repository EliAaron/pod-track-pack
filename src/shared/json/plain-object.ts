/** Returns true for objects like `{ a: 1 }`, false for arrays, null, and primitive values. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
