import type { GoogleAuthorization } from "./google-requests";

/**
 * Has requests made with the app's own API key, in nobody's name: they reach only what is shared by a link,
 * and can only read it.
 */
export function createKeyAuthorization(apiKey: string): GoogleAuthorization {
  return {
    getHeaders: () => Promise.resolve({ "x-goog-api-key": apiKey }),
    // There is no other key to go on with: the request fails
    noteRefused: () => undefined,
  };
}
