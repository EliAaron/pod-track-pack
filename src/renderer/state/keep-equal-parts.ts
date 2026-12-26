/** An object of plain data, by its fields. */
type PlainObject = Readonly<Record<string, unknown>>;

/**
 * Returns newer plain data (objects and lists of plain values) in which every part that equals the one before
 * is the earlier object itself, and so is the whole when nothing is different. What is drawn or worked out
 * from a part that didn't change is then neither drawn nor worked out again.
 */
export function keepEqualParts<TData>(before: unknown, now: TData): TData {
  if (Array.isArray(before) && Array.isArray(now)) {
    return keepEqualEntries(before, now) as TData;
  }
  if (isPlainObject(before) && isPlainObject(now)) {
    return keepEqualFields(before, now) as TData;
  }
  return now;
}

/**
 * Compares each entry with the one that was at its place. An entry that joined the list or left it has moved
 * the ones after it: these are found as far from the list's end as they were.
 */
function keepEqualEntries(before: readonly unknown[], now: readonly unknown[]): readonly unknown[] {
  const addedCount = now.length - before.length;
  const entries = now.map((entry, index) => {
    const keptEntry = keepEqualParts(before[index], entry);
    return addedCount === 0 || keptEntry === before[index]
      ? keptEntry
      : keepEqualParts(before[index - addedCount], keptEntry);
  });
  const isUnchanged = addedCount === 0 && entries.every((entry, index) => entry === before[index]);
  return isUnchanged ? before : entries;
}

function keepEqualFields(before: PlainObject, now: PlainObject): PlainObject {
  const fields = Object.entries(now).map(
    ([name, value]) => [name, keepEqualParts(before[name], value)] as const,
  );
  const isUnchanged =
    fields.length === Object.keys(before).length &&
    fields.every(([name, value]) => name in before && value === before[name]);
  return isUnchanged ? before : Object.fromEntries(fields);
}

function isPlainObject(value: unknown): value is PlainObject {
  return (
    typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype
  );
}
