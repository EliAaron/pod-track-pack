import { createReadStream, createWriteStream } from "node:fs";
import { rm } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { PlainFailure } from "../failures/plain-failure";
import { downloadWebFile } from "../network/web-file-downloads";
import { runProgram } from "../processes/run-program";
import { calculateFileSha256 } from "./file-checksum";
import {
  toFetchedFraction,
  type HelperProgramDefinition,
  type ProgramFetchContext,
} from "./helper-program-definition";

/** Where ffmpeg comes from: one program file for 64-bit Windows, packed with gzip. */
const FFMPEG_DOWNLOAD_URL =
  "https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/ffmpeg-win32-x64.gz";

/**
 * The SHA-256 checksum of that version's unpacked program file, as its release states it. A file that
 * differs is not used. It changes together with the address above.
 */
const FFMPEG_SHA256_CHECKSUM = "04e1307997530f9cf2fe35cba2ca7e8875ca91da02f89d6c7243df819c94ad00";

/** The version in the first line ffmpeg prints, e.g. "ffmpeg version 6.1.1-essentials_build ...". */
const VERSION_LINE_PATTERN = /^ffmpeg version (\S+)/;

/** The numbers a version starts with, e.g. "6.1.1" of "6.1.1-essentials_build-www.gyan.dev". */
const VERSION_NUMBERS_PATTERN = /^\d+(?:\.\d+)*/;

/** ffmpeg: converts sound to MP3 and writes the tags. It stays at the version it was fetched at. */
export const ffmpegProgram: HelperProgramDefinition = {
  id: "ffmpeg",
  name: "ffmpeg",
  purpose: "Converts audio to MP3 and writes tags",
  fileName: "ffmpeg.exe",
  fetchInto: fetchFfmpegInto,
  readVersion: readFfmpegVersion,
};

/** Downloads the packed program, unpacks it into the target file, and checks it against its checksum. */
async function fetchFfmpegInto(
  targetFilePath: string,
  context: ProgramFetchContext,
): Promise<void> {
  const packedFilePath = `${targetFilePath}.gz`;
  try {
    await downloadWebFile(FFMPEG_DOWNLOAD_URL, packedFilePath, {
      onProgress: (progress) => context.reportFetchedFraction(toFetchedFraction(progress)),
    });
    await unpackGzipFile(packedFilePath, targetFilePath);
  } finally {
    await rm(packedFilePath, { force: true });
  }
  if ((await calculateFileSha256(targetFilePath)) !== FFMPEG_SHA256_CHECKSUM) {
    throw new PlainFailure("Its file didn't match the checksum the app holds for it.");
  }
}

/** Unpacks a gzip file into another file. Fails plainly when the packed file is damaged. */
async function unpackGzipFile(packedFilePath: string, targetFilePath: string): Promise<void> {
  try {
    await pipeline(
      createReadStream(packedFilePath),
      createGunzip(),
      createWriteStream(targetFilePath),
    );
  } catch (error) {
    throw new PlainFailure("Its file arrived damaged.", { cause: error });
  }
}

/** Runs ffmpeg and returns the version it prints, shortened to its numbers where it starts with them. */
async function readFfmpegVersion(programPath: string): Promise<string> {
  const { exitCode, standardOutput } = await runProgram(programPath, ["-version"]);
  const version = VERSION_LINE_PATTERN.exec(standardOutput)?.[1];
  if (exitCode !== 0 || version === undefined) {
    throw new PlainFailure("ffmpeg couldn't be run.");
  }
  return VERSION_NUMBERS_PATTERN.exec(version)?.[0] ?? version;
}
