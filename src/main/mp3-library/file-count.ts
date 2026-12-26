/** Writes a number of files, e.g. "1 file" or "3 files". */
export function writeFileCount(count: number): string {
  return count === 1 ? "1 file" : `${count} files`;
}
