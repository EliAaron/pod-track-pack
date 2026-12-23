/** Returns how much files take together, in bytes. */
export function sumSizes(files: readonly { sizeBytes: number }[]): number {
  return files.reduce((sizeBytes, file) => sizeBytes + file.sizeBytes, 0);
}
