import type { Download } from "./download";

/**
 * The share of a sound download's progress that converting makes up; fetching makes up the rest (the
 * two can go on together, where the sound is converted as it arrives).
 */
const SOUND_CONVERSION_SHARE = 0.5;

/**
 * How far a download is as a whole (0 to 1): fetching and converting together, so it only grows as the
 * download goes from the one to the other. A video file is only placed after fetching, so its fetching is
 * all of it. Null where it can't be told: while the size of what is fetched isn't known, and for a
 * download that ended without its file.
 */
export function readDownloadDoneFraction(
  download: Pick<Download, "form" | "state" | "fetchedFraction" | "convertedFraction">,
): number | null {
  const isVideo = download.form === "video";
  switch (download.state) {
    case "waiting":
      return 0;
    case "fetching":
      if (download.fetchedFraction === null) {
        return null;
      }
      return isVideo
        ? download.fetchedFraction
        : combineSoundSteps(download.fetchedFraction, download.convertedFraction ?? 0);
    case "converting":
      return isVideo ? 1 : combineSoundSteps(1, download.convertedFraction ?? 0);
    case "finished":
      return 1;
    case "failed":
    case "cancelled":
      return null;
  }
}

function combineSoundSteps(fetchedFraction: number, convertedFraction: number): number {
  return (
    fetchedFraction * (1 - SOUND_CONVERSION_SHARE) + convertedFraction * SOUND_CONVERSION_SHARE
  );
}
