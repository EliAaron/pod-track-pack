import type { Mp3LibraryKindId } from "@shared/mp3-library/mp3-library-kinds";
import type { LibraryKind, LibraryKindLookup } from "./library-kind";

/** The kinds of MP3 library there are. */
export class LibraryKinds implements LibraryKindLookup {
  private readonly kindsById: ReadonlyMap<Mp3LibraryKindId, LibraryKind>;

  constructor(kinds: readonly LibraryKind[]) {
    this.kindsById = new Map(kinds.map((kind) => [kind.id, kind]));
  }

  get(kindId: Mp3LibraryKindId): LibraryKind {
    const kind = this.kindsById.get(kindId);
    if (!kind) {
      throw new Error(`Unknown kind of MP3 library "${kindId}".`);
    }
    return kind;
  }

  listOffered(): Mp3LibraryKindId[] {
    return [...this.kindsById.values()].filter((kind) => kind.isOffered).map((kind) => kind.id);
  }
}
