import { PlainFailure } from "../failures/plain-failure";
import { downloadWebFile } from "../network/web-file-downloads";
import { fetchWebText } from "../network/web-requests";
import { runProgram } from "../processes/run-program";
import { calculateFileSha256, findPublishedChecksum } from "./file-checksum";
import {
  toFetchedFraction,
  type HelperProgramDefinition,
  type ProgramFetchContext,
} from "./helper-program-definition";

/** The folder of yt-dlp's newest version: its files are fetched by their names. */
const LATEST_VERSION_URL = "https://github.com/yt-dlp/yt-dlp/releases/latest/download";

/** The name of yt-dlp's program file for Windows among a version's files. */
const PUBLISHED_FILE_NAME = "yt-dlp.exe";

/** The name of the list of SHA-256 checksums that yt-dlp publishes with every version. */
const CHECKSUM_LIST_NAME = "SHA2-256SUMS";

/**
 * yt-dlp: lists and downloads from YouTube. YouTube changes often, so the app replaces it with its newest
 * version when one is out.
 */
export const ytDlpProgram: HelperProgramDefinition = {
  id: "ytDlp",
  name: "yt-dlp",
  purpose: "Lists and downloads from YouTube",
  fileName: "yt-dlp.exe",
  fetchInto: fetchYtDlpInto,
  readVersion: readYtDlpVersion,
  isNewerVersionOut: isNewerYtDlpOut,
};

/** Downloads the newest program file and checks it against its published checksum. */
async function fetchYtDlpInto(targetFilePath: string, context: ProgramFetchContext): Promise<void> {
  await downloadWebFile(`${LATEST_VERSION_URL}/${PUBLISHED_FILE_NAME}`, targetFilePath, {
    onProgress: (progress) => context.reportFetchedFraction(toFetchedFraction(progress)),
  });
  const publishedChecksum = await fetchPublishedChecksum();
  if ((await calculateFileSha256(targetFilePath)) !== publishedChecksum) {
    throw new PlainFailure("Its file didn't match the checksum yt-dlp publishes.");
  }
}

/** Returns the checksum yt-dlp publishes for its newest program file. */
async function fetchPublishedChecksum(signal?: AbortSignal): Promise<string> {
  const checksumList = await fetchWebText(`${LATEST_VERSION_URL}/${CHECKSUM_LIST_NAME}`, {
    signal,
  });
  const publishedChecksum = findPublishedChecksum(checksumList.text, PUBLISHED_FILE_NAME);
  if (publishedChecksum === undefined) {
    throw new PlainFailure("yt-dlp's list of checksums couldn't be read.");
  }
  return publishedChecksum;
}

/** Runs yt-dlp and returns the version it prints, e.g. "2026.12.12". */
async function readYtDlpVersion(programPath: string): Promise<string> {
  const { exitCode, standardOutput } = await runProgram(programPath, ["--version"]);
  const version = standardOutput.trim();
  if (exitCode !== 0 || version.length === 0) {
    throw new PlainFailure("yt-dlp couldn't be run.");
  }
  return version;
}

/** A newer version is out when the newest program file's checksum differs from the file's own. */
async function isNewerYtDlpOut(programPath: string, signal?: AbortSignal): Promise<boolean> {
  const publishedChecksum = await fetchPublishedChecksum(signal);
  return (await calculateFileSha256(programPath)) !== publishedChecksum;
}
