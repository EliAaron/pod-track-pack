import type { SourceKindDescription } from "./source-kind-description";

/** The ids of the YouTube kind's options. */
export const YOUTUBE_OPTION_IDS = { shorts: "shorts", liveBroadcasts: "liveBroadcasts" } as const;

/** A YouTube channel or playlist. */
export const YOUTUBE_KIND: SourceKindDescription = {
  label: "YouTube",
  linkName: "YouTube",
  hasItemLinks: true,
  episodeFamily: "youtube",
  isSoundConverted: true,
  options: [
    {
      id: YOUTUBE_OPTION_IDS.shorts,
      label: "Shorts",
      description: "Include the channel's Shorts.",
      isOnByDefault: false,
    },
    {
      id: YOUTUBE_OPTION_IDS.liveBroadcasts,
      label: "Finished live broadcasts",
      description: "Include live broadcasts once they have ended.",
      isOnByDefault: true,
    },
  ],
};
