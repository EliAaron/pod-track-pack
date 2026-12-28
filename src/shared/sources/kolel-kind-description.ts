import type { SourceKindDescription } from "./source-kind-description";

/** A channel on Kolel (kolel.org), a site of Torah lessons on video. */
export const KOLEL_KIND: SourceKindDescription = {
  label: "Kolel",
  linkName: "Kolel",
  hasItemLinks: true,
  // Most of its videos are copies from YouTube, and Kolel tells their YouTube ids
  episodeFamily: "youtube",
  isSoundConverted: true,
  options: [],
};
