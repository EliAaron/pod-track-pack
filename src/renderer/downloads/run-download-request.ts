/**
 * Lets a button's request about the downloads run. What it changes shows in the downloads' status; a
 * request that fails is written to the log.
 */
export function runDownloadRequest(request: Promise<void>): void {
  request.catch((error: unknown) => console.error("A request about the downloads failed.", error));
}
