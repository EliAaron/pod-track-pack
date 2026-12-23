/** The "Content-Range" header of a part of a file, e.g. "bytes 1000-4999/5000". */
const CONTENT_RANGE_PATTERN = /^bytes (\d+)-(\d+)\/(\d+)$/i;

/**
 * True when an answer's "Content-Range" header says that it brings the rest of a file, from the given byte
 * to its end, and the file is as long as it was known to be.
 */
export function isRestOfFile(
  contentRange: string | null,
  firstByte: number,
  totalBytes: number,
): boolean {
  const match = CONTENT_RANGE_PATTERN.exec(contentRange?.trim() ?? "");
  return (
    match !== null &&
    Number(match[1]) === firstByte &&
    Number(match[2]) === totalBytes - 1 &&
    Number(match[3]) === totalBytes
  );
}
