import { describe, expect, it } from "vitest";
import { describeYtDlpFailure, readYtDlpFailure } from "./yt-dlp-failures";

/** Returns the plain reason read from one error line of yt-dlp's; null when it reads as another cause. */
function readPlainReason(errorLine: string): string | null {
  const failure = readYtDlpFailure(errorLine);
  return failure.cause === "plain" ? failure.reason : null;
}

describe("readYtDlpFailure", () => {
  it("reads the reasons that are the video's own", () => {
    const reasonsByErrorLine: [errorLine: string, reason: string][] = [
      [
        "ERROR: [youtube] o2IxgkQ2HzE: Private video. Sign in if you've been granted access to this video",
        "This video is private.",
      ],
      [
        "ERROR: [youtube] o2IxgkQ2HzE: Join this channel to get access to members-only content like this video, and other exclusive perks.",
        "This video is for the channel's members only.",
      ],
      [
        "ERROR: [youtube] o2IxgkQ2HzE: Sign in to confirm your age. This video may be inappropriate for some users.",
        "This video is age-restricted, which needs an account.",
      ],
      [
        "ERROR: [youtube] o2IxgkQ2HzE: This live event will begin in 3 hours.",
        "This video hasn't started yet.",
      ],
      ["ERROR: [youtube] o2IxgkQ2HzE: Premieres in 2 days", "This video hasn't started yet."],
      [
        "ERROR: [youtube] o2IxgkQ2HzE: The uploader has not made this video available in your country",
        "This video is not shown in this country.",
      ],
      [
        "ERROR: [youtube] o2IxgkQ2HzE: Video unavailable. This video is no longer available because the YouTube account associated with this video has been terminated.",
        "This video is no longer available.",
      ],
    ];
    for (const [errorLine, reason] of reasonsByErrorLine) {
      expect(readPlainReason(errorLine)).toBe(reason);
    }
  });

  it("reads the reasons that are the list's own, and the network's", () => {
    const reasonsByErrorLine: [errorLine: string, reason: string][] = [
      [
        "ERROR: [youtube:tab] PLCFNV3bh97ooo1KMjlxcTzictTiN81kRI: The playlist does not exist.",
        "This playlist wasn't found, or is private.",
      ],
      [
        "ERROR: [youtube:tab] @NoSuchChannel: Unable to download webpage: HTTP Error 404: Not Found (caused by <HTTPError 404: Not Found>)",
        "This YouTube address wasn't found.",
      ],
      [
        "ERROR: [youtube:tab] @Shomersaf: Unable to download webpage: HTTP Error 429: Too Many Requests",
        "YouTube says it was asked too often. Try again later.",
      ],
      [
        "ERROR: [youtube] o2IxgkQ2HzE: Unable to download webpage: [Errno 11001] getaddrinfo failed (caused by TransportError('[Errno 11001] getaddrinfo failed'))",
        "YouTube couldn't be reached.",
      ],
      [
        "ERROR: [youtube] o2IxgkQ2HzE: Unable to download webpage: [SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: unable to get local issuer certificate (_ssl.c:1032)",
        "The connection couldn't be trusted (certificate).",
      ],
    ];
    for (const [errorLine, reason] of reasonsByErrorLine) {
      expect(readPlainReason(errorLine)).toBe(reason);
    }
  });

  it("tells a tab that the channel doesn't have", () => {
    expect(
      readYtDlpFailure(
        "ERROR: [youtube:tab] UC4QobU6STFB0P71PMvOGN5A: This channel does not have a streams tab",
      ),
    ).toEqual({ cause: "missingTab" });
  });

  it("tells plainly that Windows refused to let Firefox's cookies be read", () => {
    const failure = readYtDlpFailure(
      String.raw`ERROR: [Errno 13] Permission denied: 'C:\Users\someone\AppData\Roaming\Mozilla\Firefox\Profiles\abc.default-release\cookies.sqlite'`,
    );

    expect(failure).toEqual({
      cause: "plain",
      reason:
        "Firefox's sign-in to YouTube couldn't be read: Windows refused to let its cookies be " +
        "read. Closing Firefox may help.",
    });
  });

  it("tells plainly that Firefox's sign-in couldn't be read", () => {
    const failure = readYtDlpFailure(
      String.raw`ERROR: could not find firefox cookies database in C:\Users\someone\AppData\Roaming\Mozilla\Firefox\Profiles`,
    );

    expect(failure).toEqual({
      cause: "plain",
      reason:
        "Firefox's sign-in to YouTube couldn't be read: Firefox may not be set up on this computer.",
    });
  });

  it("tells that YouTube asks to sign in, written with either apostrophe", () => {
    const errorLines = [
      "ERROR: [youtube] o2IxgkQ2HzE: Sign in to confirm you’re not a bot. Use --cookies-from-browser or --cookies for the authentication.",
      "ERROR: [youtube] o2IxgkQ2HzE: Sign in to confirm you're not a bot. This helps protect our community.",
    ];
    for (const errorLine of errorLines) {
      expect(readYtDlpFailure(errorLine)).toEqual({ cause: "refused" });
    }
  });

  it("tells the ways an outdated yt-dlp fails", () => {
    const errorLines = [
      "ERROR: [youtube] jNQXAC9IVRw: Requested format is not available. Use --list-formats for a list of available formats",
      "ERROR: [youtube] jNQXAC9IVRw: Signature extraction failed: Some formats may be missing",
      "ERROR: [youtube] jNQXAC9IVRw: Unable to extract initial player response; please report this issue",
      "ERROR: unable to download video data: HTTP Error 403: Forbidden",
      "ERROR: [youtube] jNQXAC9IVRw: No video formats found!",
    ];
    for (const errorLine of errorLines) {
      expect(readYtDlpFailure(errorLine)).toEqual({ cause: "outdated" });
    }
  });

  it("gives yt-dlp's own last error line for a reason not known, without the line's start", () => {
    const errorOutput = [
      "WARNING: [youtube] jNQXAC9IVRw: Some web client https formats have been skipped",
      "ERROR: [youtube] jNQXAC9IVRw: An earlier thing went wrong",
      "ERROR: [youtube] jNQXAC9IVRw: Something new went wrong",
    ].join("\r\n");

    expect(readYtDlpFailure(errorOutput)).toEqual({
      cause: "unknown",
      detail: "Something new went wrong",
    });
  });

  it("reads only the error lines, not what a warning says", () => {
    const errorOutput = [
      "WARNING: [youtube] Sign in to confirm you're not a bot",
      "WARNING: [youtube] Private video",
      "ERROR: Postprocessing: ffmpeg not found",
    ].join("\n");

    expect(readYtDlpFailure(errorOutput)).toEqual({
      cause: "unknown",
      detail: "Postprocessing: ffmpeg not found",
    });
  });

  it("gives the output's last line when yt-dlp wrote no error line, and nothing for no output", () => {
    expect(readYtDlpFailure("Traceback (most recent call last):\nMemoryError\n")).toEqual({
      cause: "unknown",
      detail: "MemoryError",
    });
    expect(readYtDlpFailure("")).toEqual({ cause: "unknown", detail: "" });
  });

  it("cuts a long detail", () => {
    const failure = readYtDlpFailure(`ERROR: ${"word ".repeat(100)}`);

    expect(failure.cause === "unknown" && failure.detail.length).toBe(201);
    expect(failure.cause === "unknown" && failure.detail.endsWith("…")).toBe(true);
  });
});

describe("describeYtDlpFailure", () => {
  it("gives a plain reason as it is", () => {
    expect(
      describeYtDlpFailure({ cause: "plain", reason: "This video is private." }, "video"),
    ).toBe("This video is private.");
  });

  it("names what YouTube refused, and what waits for yt-dlp's next version", () => {
    expect(describeYtDlpFailure({ cause: "refused" }, "channel")).toBe(
      "YouTube asks this computer to sign in before it gives this channel.",
    );
    expect(describeYtDlpFailure({ cause: "outdated" }, "video")).toBe(
      "YouTube changed, and yt-dlp can't read it yet: YouTube downloads wait for yt-dlp's next version.",
    );
    expect(describeYtDlpFailure({ cause: "outdated" }, "playlist")).toBe(
      "YouTube changed, and yt-dlp can't read it yet: YouTube lists wait for yt-dlp's next version.",
    );
  });

  it("gives yt-dlp's own words for a reason not known, where it has some", () => {
    expect(
      describeYtDlpFailure({ cause: "unknown", detail: "Something new went wrong" }, "video"),
    ).toBe("yt-dlp couldn't read this video (Something new went wrong).");
    expect(describeYtDlpFailure({ cause: "unknown", detail: "" }, "playlist")).toBe(
      "yt-dlp couldn't read this playlist.",
    );
  });

  it("says that a channel has no such list", () => {
    expect(describeYtDlpFailure({ cause: "missingTab" }, "channel")).toBe(
      "This channel has no such list.",
    );
  });
});
