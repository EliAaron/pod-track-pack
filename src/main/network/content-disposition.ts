import { readLastPathPart } from "../files/file-name-parts";
import { decodeAddressText } from "./address-text";

/** What a server's "Content-Disposition" header says of what it sends. */
interface ContentDisposition {
  /** True where it is meant to be saved as a file, not shown as a page. */
  isAttachment: boolean;
  /** The name the server gives the file, as it is (not made safe for a drive); null where it gives none. */
  fileName: string | null;
}

/** One value of the header, e.g. `filename="My file.zip"`; a value in quotes may hold semicolons. */
const PARAMETER_PATTERN = /(?:^|;)\s*([\w*-]+)\s*=\s*("(?:[^"\\]|\\.)*"|[^;]*)/g;

/** A name that states its own encoding (RFC 8187), e.g. `UTF-8''%D7%A9%D7%9C%D7%95%D7%9D.zip`. */
const ENCODED_NAME_PATTERN = /^([\w-]+)'[^']*'(.+)$/;

/**
 * Reads a "Content-Disposition" header. It is read as leniently as browsers do, since many servers don't
 * keep to its rules: names with spaces and no quotes, written as in an address (`%D7%A9`), or with folders.
 */
export function readContentDisposition(header: string | null): ContentDisposition {
  const text = header ?? "";
  const parameters = readParameters(text);
  const fileName =
    // The name with its encoding is there for programs that know it, beside a plainer one for the others
    readEncodedName(parameters.get("filename*")) ??
    decodeAddressText(parameters.get("filename") ?? "");
  return {
    isAttachment: /^\s*attachment\b/i.test(text),
    fileName: readLastPathPart(fileName),
  };
}

/** Returns the header's values by their names in small letters, without the quotes around them. */
function readParameters(header: string): ReadonlyMap<string, string> {
  return new Map(
    Array.from(header.matchAll(PARAMETER_PATTERN), ([, name = "", value = ""]) => [
      name.toLowerCase(),
      removeQuotes(value.trim()),
    ]),
  );
}

/** Removes the quotes around a value, and the backslash before a quote or a backslash inside it. */
function removeQuotes(value: string): string {
  return value.startsWith('"') ? value.replace(/^"|"$/g, "").replace(/\\(["\\])/g, "$1") : value;
}

/** Reads a name that states its own encoding; null where there is none, or it can't be read. */
function readEncodedName(value: string | undefined): string | null {
  const [, encoding, encodedName] = ENCODED_NAME_PATTERN.exec(value ?? "") ?? [];
  if (encoding === undefined || encodedName === undefined) {
    return null;
  }
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(decodePercentsToBytes(encodedName));
  } catch {
    // An encoding that isn't known, or bytes that aren't of it
    return null;
  }
}

/** Returns the bytes of a text in which every `%XX` stands for a byte. */
function decodePercentsToBytes(text: string): Uint8Array {
  const characters = text.replace(/%([\da-f]{2})/gi, (_percent, hexadecimal: string) =>
    String.fromCharCode(Number.parseInt(hexadecimal, 16)),
  );
  return Buffer.from(characters, "latin1");
}
