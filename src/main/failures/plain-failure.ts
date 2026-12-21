/**
 * A failure whose message is a plain reason the user can read as it is, e.g. "The network filter blocked
 * this address." Thrown by whatever asks a source, downloads, or runs a helper program.
 */
export class PlainFailure extends Error {
  constructor(reason: string, options?: ErrorOptions) {
    super(reason, options);
    this.name = "PlainFailure";
  }
}

/** Thrown when work is stopped on request (a cancelled download, a check given up). */
export class StoppedOnRequest extends Error {
  constructor() {
    super("Stopped on request.");
    this.name = "StoppedOnRequest";
  }
}

/** Returns true for the failure of work that was stopped on request, by this app or through a signal. */
export function isStoppedOnRequest(error: unknown): boolean {
  return (
    error instanceof StoppedOnRequest || (error instanceof Error && error.name === "AbortError")
  );
}

/**
 * Returns the reason to show for a failure: a plain failure's own words, for work that was stopped a line
 * that says so, and for anything unexpected a general line with the error's text (it is logged in full by
 * whoever caught it).
 */
export function describeFailure(error: unknown): string {
  if (error instanceof PlainFailure) {
    return error.message;
  }
  if (isStoppedOnRequest(error)) {
    return "It was stopped before it was done.";
  }
  const detail = error instanceof Error ? error.message : String(error);
  return `Something unexpected went wrong (${detail}).`;
}
