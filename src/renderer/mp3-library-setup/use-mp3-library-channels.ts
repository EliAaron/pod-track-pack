import { useMemo } from "react";
import type { Channel } from "@shared/channels/channel";
import { keepKnownLibraryIds } from "@shared/mp3-library/library-destinations";
import { useChannelOverviews } from "@/channels/channels-status";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useDestinationMp3LibraryIds } from "@/mp3-library/mp3-library-status";

/** The channels, and which of them go to an MP3 library. */
interface Mp3LibraryChannels {
  /** Every channel, in the channels' order. */
  channels: readonly Channel[];
  /** The ids of the ones whose files go to the library. */
  chosenIds: ReadonlySet<string>;
  /** The ids of the ones among these whose files go to no other library. */
  exclusiveIds: ReadonlySet<string>;
}

/** Returns the channels, and which of them go to the MP3 library that the component is about. */
export function useMp3LibraryChannels(): Mp3LibraryChannels {
  const libraryId = useMp3LibraryId();
  const libraryIds = useDestinationMp3LibraryIds();
  const overviews = useChannelOverviews();
  return useMemo(() => {
    const channels = overviews.map(({ channel }) => channel);
    const destinations = channels
      .map(({ id, mp3LibraryIds }) => ({
        channelId: id,
        libraryIds: keepKnownLibraryIds(mp3LibraryIds, libraryIds),
      }))
      .filter((destination) => destination.libraryIds.includes(libraryId));
    return {
      channels,
      chosenIds: new Set(destinations.map(({ channelId }) => channelId)),
      exclusiveIds: new Set(
        destinations
          .filter((destination) => destination.libraryIds.length === 1)
          .map(({ channelId }) => channelId),
      ),
    };
  }, [overviews, libraryId, libraryIds]);
}
