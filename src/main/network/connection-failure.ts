import { net } from "electron";

/** How Chromium's network names its failures (e.g. `net::ERR_NAME_NOT_RESOLVED`): no answer came at all. */
const NETWORK_ERROR_PREFIX = "net::ERR_";

/**
 * Whether a failed request (Chromium's network) failed for want of a connection: the computer is offline,
 * the server couldn't be found or reached (e.g. a network without the internet), or no answer came in
 * time. An answer that came but was refused or unexpected is not one.
 */
export function isConnectionFailure(error: unknown): boolean {
  if (!net.isOnline()) {
    return true;
  }
  if (!(error instanceof Error)) {
    return false;
  }
  return error.name === "TimeoutError" || error.message.startsWith(NETWORK_ERROR_PREFIX);
}
