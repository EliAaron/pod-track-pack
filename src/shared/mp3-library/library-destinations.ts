import { getChannelTagName, type Channel } from "@shared/channels/channel";
import { toAlbumKey } from "./album-key";

/** What decides which MP3 libraries a file goes to. */
interface FileOrigin {
  /** The channel it was downloaded for; null for none (a single link, or a file put there by hand). */
  channelId: string | null;
  /** The album it counts in. */
  albumName: string;
  /** The libraries the user chose for it, by their ids; null where its channel decides. */
  chosenLibraryIds: readonly string[] | null;
}

/** What a file's MP3 libraries are found among. */
export interface DestinationChoices {
  channels: readonly Pick<Channel, "id" | "name" | "tagName" | "mp3LibraryIds">[];
  /** Every library's id, in the libraries' order. */
  libraryIds: readonly string[];
}

/**
 * Returns the ids of the MP3 libraries a file goes to, in the libraries' order: the ones chosen for it,
 * otherwise its channel's, or those of the channel whose files are tagged with its album. Any other file
 * goes to the first library.
 */
export function findDestinationLibraryIds(
  origin: FileOrigin,
  { channels, libraryIds }: DestinationChoices,
): string[] {
  const channel =
    channels.find(({ id }) => id === origin.channelId) ??
    channels.find(
      (candidate) => toAlbumKey(getChannelTagName(candidate)) === toAlbumKey(origin.albumName),
    );
  return keepKnownLibraryIds(origin.chosenLibraryIds ?? channel?.mp3LibraryIds ?? [], libraryIds);
}

/**
 * Returns the chosen ids that are of an MP3 library, in the libraries' order; the first library's where
 * none is (nothing was chosen yet, or the chosen library was removed).
 */
export function keepKnownLibraryIds(
  chosenIds: readonly string[],
  libraryIds: readonly string[],
): string[] {
  const knownIds = libraryIds.filter((libraryId) => chosenIds.includes(libraryId));
  return knownIds.length > 0 ? knownIds : libraryIds.slice(0, 1);
}

/** Returns the albums of the channels whose files go to all of the given MP3 libraries, by `toAlbumKey`. */
export function listCommonAlbumKeys(
  comparedLibraryIds: readonly string[],
  { channels, libraryIds }: DestinationChoices,
): ReadonlySet<string> {
  const commonChannels = channels.filter((channel) => {
    const channelLibraryIds = keepKnownLibraryIds(channel.mp3LibraryIds, libraryIds);
    return comparedLibraryIds.every((libraryId) => channelLibraryIds.includes(libraryId));
  });
  return new Set(commonChannels.map((channel) => toAlbumKey(getChannelTagName(channel))));
}

/** One MP3 library to add to the chosen ones, or to take away from them. */
interface LibraryChoiceChange {
  libraryId: string;
  isChosen: boolean;
}

/**
 * Returns the chosen ids after one library's was added or taken away, in the libraries' order. The last
 * one can't be taken away: files always go somewhere.
 */
export function changeChosenLibraryIds(
  chosenIds: readonly string[],
  { libraryId, isChosen }: LibraryChoiceChange,
  libraryIds: readonly string[],
): string[] {
  const knownIds = keepKnownLibraryIds(chosenIds, libraryIds);
  const changedIds = libraryIds.filter((id) =>
    id === libraryId ? isChosen : knownIds.includes(id),
  );
  return changedIds.length > 0 ? changedIds : knownIds;
}
