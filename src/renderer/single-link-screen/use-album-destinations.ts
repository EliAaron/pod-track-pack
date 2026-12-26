import { useState } from "react";
import { findDestinationLibraryIds } from "@shared/mp3-library/library-destinations";
import { useDestinationChoices } from "@/mp3-library/destination-choices";

/** Which MP3 libraries a file tagged with an album goes to, and a way to choose others for it. */
interface AlbumDestinations {
  /** The libraries' ids. */
  libraryIds: string[];
  /** The libraries that were chosen by hand; null while the album's channel decides. */
  handChosenLibraryIds: string[] | null;
  /** True when there is more than one library. */
  areChoosable: boolean;
  choose: (libraryIds: string[]) => void;
}

/**
 * Returns the MP3 libraries a file goes to: those of the channel whose album it is tagged with, otherwise
 * the first one, until others are chosen by hand. That choice stays when the album changes.
 */
export function useAlbumDestinations(albumName: string): AlbumDestinations {
  const [handChosenLibraryIds, setHandChosenLibraryIds] = useState<string[] | null>(null);
  const choices = useDestinationChoices();
  return {
    libraryIds: findDestinationLibraryIds(
      { channelId: null, albumName, chosenLibraryIds: handChosenLibraryIds },
      choices,
    ),
    handChosenLibraryIds,
    areChoosable: choices.libraryIds.length > 1,
    choose: setHandChosenLibraryIds,
  };
}
