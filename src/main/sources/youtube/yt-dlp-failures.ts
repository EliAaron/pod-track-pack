// Reads why a yt-dlp run failed, from what it wrote on its error output.

/** Why a yt-dlp run failed, as far as its own words tell. */
export type YtDlpFailure =
  /** For a reason of the video or the list itself, which can be told as it is. */
  | { cause: "plain"; reason: string }
  /** The channel has no such tab (e.g. no live broadcasts): nothing to list, not a real failure. */
  | { cause: "missingTab" }
  /** YouTube wants a sign-in to go on, which is also how a request blocked on its way shows. */
  | { cause: "refused" }
  /** In a way an outdated yt-dlp fails after YouTube changed its site. */
  | { cause: "outdated" }
  /** For a reason not known here; `detail` is yt-dlp's own last error line. */
  | { cause: "unknown"; detail: string };

/** The plain reasons of the failures that are about the video or the list itself, by yt-dlp's words. */
const PLAIN_REASONS: readonly (readonly [wordsPattern: RegExp, reason: string])[] = [
  [
    /permission denied.*cookies\.sqlite/i,
    "Firefox's sign-in to YouTube couldn't be read: Windows refused to let its cookies be read. " +
      "Closing Firefox may help.",
  ],
  [
    /could not find firefox cookies database|failed to (?:load|read|decrypt) cookies/i,
    "Firefox's sign-in to YouTube couldn't be read: Firefox may not be set up on this computer.",
  ],
  [/private video/i, "This video is private."],
  [
    /members[- ]only|available to this channel's members|join this channel/i,
    "This video is for the channel's members only.",
  ],
  [
    /confirm your age|age[- ]restricted|inappropriate for some users/i,
    "This video is age-restricted, which needs an account.",
  ],
  [/live event will begin|premieres in|will begin in/i, "This video hasn't started yet."],
  [
    /not available in your country|not made this video available/i,
    "This video is not shown in this country.",
  ],
  [
    /video unavailable|has been removed|no longer available|account associated with this video|video is not available/i,
    "This video is no longer available.",
  ],
  [/playlist does not exist|playlist is private/i, "This playlist wasn't found, or is private."],
  [
    /channel does not exist|unable to recognize tab page|HTTP Error 404/i,
    "This YouTube address wasn't found.",
  ],
  [/HTTP Error 429|too many requests/i, "YouTube says it was asked too often. Try again later."],
  [
    /getaddrinfo|timed out|connection (?:reset|refused|aborted)|network is unreachable|temporary failure in name resolution/i,
    "YouTube couldn't be reached.",
  ],
  [
    /certificate verify failed|CERTIFICATE_VERIFY_FAILED/,
    "The connection couldn't be trusted (certificate).",
  ],
];

const MISSING_TAB_PATTERN = /does not have a \w+ tab/i;

const REFUSED_PATTERN = /sign in to confirm you.{0,3}re not a bot|confirm you are not a bot/i;

/** The ways an outdated yt-dlp fails: it can't read YouTube's pages or player, or the files are refused. */
const OUTDATED_PATTERN =
  /signature extraction failed|nsig extraction failed|unable to extract|failed to extract|HTTP Error 403|requested format is not available|no video formats found|failed to parse|challenge solving failed/i;

/** Reads why a run failed from its error output (its lines that start with "ERROR:"). */
export function readYtDlpFailure(errorOutput: string): YtDlpFailure {
  const errorLines = errorOutput
    .split(/\r?\n/)
    .filter((line) => line.startsWith("ERROR:"))
    .map((line) => line.slice("ERROR:".length).trim());
  const errorText = errorLines.join("\n");
  if (MISSING_TAB_PATTERN.test(errorText)) {
    return { cause: "missingTab" };
  }
  const plainReason = PLAIN_REASONS.find(([wordsPattern]) => wordsPattern.test(errorText));
  if (plainReason) {
    return { cause: "plain", reason: plainReason[1] };
  }
  if (REFUSED_PATTERN.test(errorText)) {
    return { cause: "refused" };
  }
  if (OUTDATED_PATTERN.test(errorText)) {
    return { cause: "outdated" };
  }
  return { cause: "unknown", detail: shortenDetail(errorLines.at(-1) ?? lastLine(errorOutput)) };
}

/** The longest detail of an unknown failure that is shown. */
const LONGEST_DETAIL_CHARACTERS = 200;

/** Returns yt-dlp's error line without its "[youtube] id:" start, cut to a length that can be shown. */
function shortenDetail(errorLine: string): string {
  const detail = errorLine.replace(/^\[[^\]]+\]\s*(?:[\w-]+:\s*)?/, "").trim();
  return detail.length > LONGEST_DETAIL_CHARACTERS
    ? `${detail.slice(0, LONGEST_DETAIL_CHARACTERS)}…`
    : detail;
}

function lastLine(text: string): string {
  return text.trim().split(/\r?\n/).at(-1) ?? "";
}

/** What a failed run was about, as the user calls it. */
export type YtDlpSubjectNoun = "video" | "channel" | "playlist";

/** Returns the plain reason to show for a failed run. */
export function describeYtDlpFailure(failure: YtDlpFailure, noun: YtDlpSubjectNoun): string {
  switch (failure.cause) {
    case "plain":
      return failure.reason;
    case "missingTab":
      return "This channel has no such list.";
    case "refused":
      return `YouTube asks this computer to sign in before it gives this ${noun}.`;
    case "outdated": {
      const waitingWork = noun === "video" ? "downloads" : "lists";
      return `YouTube changed, and yt-dlp can't read it yet: YouTube ${waitingWork} wait for yt-dlp's next version.`;
    }
    case "unknown":
      return failure.detail === ""
        ? `yt-dlp couldn't read this ${noun}.`
        : `yt-dlp couldn't read this ${noun} (${failure.detail}).`;
  }
}
