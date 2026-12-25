import { LONGEST_OWN_FILE_NAME_LENGTH } from "../downloads/own-file-placement";
import { makeSafeFileName } from "../downloads/safe-file-name";
import { readLastPathPart, splitFileName, type FileNameParts } from "../files/file-name-parts";
import { decodeAddressText } from "../network/address-text";
import { getUsualExtension } from "../network/media-type";

/** The name of a file that nothing names. */
const FALLBACK_NAME = "download";

/** The extensions of the programs on servers that give files, e.g. "download.php?id=3". */
const SERVER_PROGRAM_EXTENSIONS: ReadonlySet<string> = new Set([
  ".php",
  ".asp",
  ".aspx",
  ".ashx",
  ".jsp",
  ".cgi",
  ".cfm",
  ".do",
]);

/** The type servers give any text, such a program's own source too. */
const PLAIN_TEXT_TYPE = "text/plain";

/** What is known of a file from the web, by which it is named. */
interface FileNaming {
  /** The name its server gives it; null where it gives none. */
  statedName: string | null;
  /** The addresses it has, the nearest to the file first. */
  addresses: readonly string[];
  /** Its type as its server states it (see `readMediaType`). */
  mediaType: string;
}

/**
 * Names a file from the web as it can be saved in Windows: by the name its server gives it, otherwise by its
 * addresses. A name without an extension gets the usual one of the file's type.
 */
export function createLinkedFileName({ statedName, addresses, mediaType }: FileNaming): string {
  const { stem, extension } =
    statedName === null ? nameByAddresses(addresses, mediaType) : splitFileName(statedName);
  const safeStem = makeSafeFileName(stem, {
    maximumLength: LONGEST_OWN_FILE_NAME_LENGTH,
    fallbackName: FALLBACK_NAME,
  });
  return `${safeStem}${extension || getUsualExtension(mediaType)}`;
}

/** Returns what a file is by its name's extension, e.g. "ZIP", "TAR.GZ"; null where it has none. */
export function describeFileType(fileName: string): string | null {
  const { extension } = splitFileName(fileName);
  return extension === "" ? null : extension.slice(1).toUpperCase();
}

/** Names a file by the first of its addresses whose name has an extension, otherwise by the first name. */
function nameByAddresses(addresses: readonly string[], mediaType: string): FileNameParts {
  const names = addresses
    .map((address) => readAddressName(address, mediaType))
    .filter((name) => name !== null);
  return names.find(({ extension }) => extension !== "") ?? names[0] ?? { stem: "", extension: "" };
}

/** Returns the name at an address's end, a server program's without its extension; null where it has none. */
function readAddressName(address: string, mediaType: string): FileNameParts | null {
  const fileName = readLastPathPart(decodeAddressText(new URL(address).pathname));
  if (fileName === null) {
    return null;
  }
  const { stem, extension } = splitFileName(fileName);
  const isServerProgram =
    SERVER_PROGRAM_EXTENSIONS.has(extension.toLowerCase()) && mediaType !== PLAIN_TEXT_TYPE;
  return { stem, extension: isServerProgram ? "" : extension };
}
