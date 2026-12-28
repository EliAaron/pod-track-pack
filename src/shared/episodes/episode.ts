import { z } from "zod";
import { EPISODE_FORMS, type ListedEpisode } from "@shared/sources/listed-episode";
import type { EpisodeFamily } from "@shared/sources/source-kind-description";

/** An episode as the app keeps it in a source's list. */
export interface SourceEpisode extends ListedEpisode {
  /**
   * When a check first found it among the source's latest (ISO time), which stands in for a missing
   * `publishedAt`. Null for what the source's first listing or a request for older ones gave: those were
   * out already.
   */
  foundAt: string | null;
}

/** A stored episode of a source's list; one that can't be read is not valid. */
export const sourceEpisodeSchema: z.ZodType<SourceEpisode, unknown> = z.object({
  id: z.string().min(1),
  title: z.string(),
  publishedAt: z.string().nullable().catch(null),
  isPublishedAtApproximate: z.boolean().catch(false),
  lengthSeconds: z.number().nonnegative().nullable().catch(null),
  sizeBytes: z.number().nonnegative().nullable().catch(null),
  mediaUrl: z.string().nullable().catch(null),
  pageUrl: z.string().nullable().catch(null),
  form: z.enum(EPISODE_FORMS).catch("regular"),
  foundAt: z.string().nullable().catch(null),
});

/**
 * Returns the key an episode is known by across the app (in the remembered episodes, in downloads): its
 * family and its source's id for it, so the same episode has one key whichever source of the family
 * listed it.
 */
export function createEpisodeKey(family: EpisodeFamily, episodeId: string): string {
  return `${family}:${episodeId}`;
}
