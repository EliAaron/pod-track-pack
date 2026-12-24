import type { AppUpdater } from "electron-updater";

/** The GitHub repository whose releases hold the app's installers (`npm run release` publishes there). */
const RELEASES_REPOSITORY = { owner: "EliAaron", repo: "pod-track-pack" } as const;

/**
 * Lets a test serve the updates from elsewhere (e.g. a local server holding a newer build): the address
 * of a folder with `latest.yml` and the installer.
 */
const TEST_FEED_ADDRESS_VARIABLE = "PODTRACKPACK_UPDATE_FEED_URL";

/** Where `electron-updater` looks for a newer version. */
type UpdateSource = Parameters<AppUpdater["setFeedURL"]>[0];

/** Where the app's updates are: the repository's releases, read as any public repository's. */
export function findUpdateSource(): UpdateSource {
  const testFeedAddress = process.env[TEST_FEED_ADDRESS_VARIABLE];
  if (testFeedAddress) {
    return { provider: "generic", url: testFeedAddress };
  }
  return { provider: "github", ...RELEASES_REPOSITORY };
}
