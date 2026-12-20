import { useEffect, useState } from "react";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { getSourceEpisodes } from "@/platform/episodes";

/** How many of a source's latest episodes its filters are tried on. */
const TRIED_EPISODE_COUNT = 100;

/**
 * Returns a source's latest episodes for trying its filters on: those its preview gave when it was only
 * just added, otherwise what its last check listed. Undefined until they are read.
 */
export function useSourceEpisodes(
  sourceId: string,
  previewedEpisodes: readonly ListedEpisode[] | undefined,
): readonly ListedEpisode[] | undefined {
  const [listedEpisodes, setListedEpisodes] = useState<ListedEpisode[]>();
  const isPreviewed = previewedEpisodes !== undefined;
  useEffect(() => {
    if (isPreviewed) {
      return undefined;
    }
    let isCurrent = true;
    getSourceEpisodes(sourceId, TRIED_EPISODE_COUNT)
      .then((episodes) => {
        if (isCurrent) {
          setListedEpisodes(episodes);
        }
      })
      .catch((error: unknown) => console.error("Could not read the source's episodes.", error));
    return () => {
      isCurrent = false;
    };
  }, [sourceId, isPreviewed]);
  return previewedEpisodes?.slice(0, TRIED_EPISODE_COUNT) ?? listedEpisodes;
}
