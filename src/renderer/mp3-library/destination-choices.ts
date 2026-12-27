import { useMemo } from "react";
import type { DestinationChoices } from "@shared/mp3-library/library-destinations";
import { useChannelOverviews } from "@/channels/channels-status";
import { useDestinationMp3LibraryIds } from "./mp3-library-status";

/** Returns what decides which MP3 libraries files go to, as it is now; the same object until it changes. */
export function useDestinationChoices(): DestinationChoices {
  const overviews = useChannelOverviews();
  const libraryIds = useDestinationMp3LibraryIds();
  return useMemo(
    () => ({ channels: overviews.map(({ channel }) => channel), libraryIds }),
    [overviews, libraryIds],
  );
}
