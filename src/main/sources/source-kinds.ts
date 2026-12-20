import type { SourceKindId } from "@shared/sources/source-kinds";
import type { RecognizedLink, SourceKind, SourceKindLookup } from "./source-kind";

/** An address pasted without its start, e.g. "youtube.com/@name": no spaces, and a dot in its host. */
const BARE_ADDRESS_PATTERN = /^[^\s/:]+\.[^\s/:]+(?:[/:?#]\S*)?$/;

/** The kinds of source, asked about a pasted link in a set order. */
export class SourceKinds implements SourceKindLookup {
  private readonly kindsById: ReadonlyMap<SourceKindId, SourceKind>;

  /**
   * @param kindsInAskingOrder Every kind, in the order they are asked about a link: a kind that takes
   *   any address (a podcast feed) comes after those that know their own links.
   */
  constructor(private readonly kindsInAskingOrder: readonly SourceKind[]) {
    this.kindsById = new Map(kindsInAskingOrder.map((kind) => [kind.id, kind]));
  }

  recognize(link: string): RecognizedLink | null {
    const address = completePastedAddress(link);
    for (const kind of this.kindsInAskingOrder) {
      const recognizedLink = kind.recognize(address);
      if (recognizedLink !== null) {
        return recognizedLink;
      }
    }
    return null;
  }

  get(kindId: SourceKindId): SourceKind {
    const kind = this.kindsById.get(kindId);
    if (!kind) {
      throw new Error(`Unknown kind of source "${kindId}".`);
    }
    return kind;
  }
}

/** Returns a pasted address trimmed, with "https://" before one that was pasted without its start. */
function completePastedAddress(pastedText: string): string {
  const address = pastedText.trim();
  return BARE_ADDRESS_PATTERN.test(address) ? `https://${address}` : address;
}
