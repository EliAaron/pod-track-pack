import type { Download, DownloadForm } from "./download";

/**
 * The share of a download's progress that its second step makes up, after fetching: writing an MP3 file
 * (which can go on while fetching does, where the sound is converted as it arrives), or joining a video's
 * picture and sound (about a tenth of a video's time: fetching runs at the line's speed, joining at the
 * disk's). The source's own sound stream and a linked file are kept as they are: fetching is all.
 */
const SECOND_STEP_SHARES: Readonly<Record<DownloadForm, number>> = {
  sound: 0.5,
  mp3File: 0.5,
  originalAudio: 0,
  video: 0.1,
  linkedFile: 0,
};

/**
 * How far a download is as a whole (0 to 1): fetching and its second step together (converting a sound,
 * joining a video), so it only grows as the download goes from the one to the other. One that waits or is
 * paused is as far as it was when it last ran. Null where it can't be told: while the size of what is
 * fetched isn't known, and for a download that ended without its file or waits to be tried again.
 */
export function readDownloadDoneFraction(
  download: Pick<Download, "form" | "state" | "fetchedFraction" | "convertedFraction">,
): number | null {
  const secondStepShare = SECOND_STEP_SHARES[download.form];
  switch (download.state) {
    case "waiting":
    case "paused":
      return combineSteps(
        download.fetchedFraction ?? 0,
        download.convertedFraction ?? 0,
        secondStepShare,
      );
    case "fetching":
      if (download.fetchedFraction === null) {
        return null;
      }
      return combineSteps(
        download.fetchedFraction,
        download.convertedFraction ?? 0,
        secondStepShare,
      );
    case "converting":
      return combineSteps(1, download.convertedFraction ?? 0, secondStepShare);
    case "finished":
      return 1;
    case "held":
    case "failed":
    case "cancelled":
      return null;
  }
}

function combineSteps(
  fetchedFraction: number,
  secondStepFraction: number,
  secondStepShare: number,
): number {
  return fetchedFraction * (1 - secondStepShare) + secondStepFraction * secondStepShare;
}
