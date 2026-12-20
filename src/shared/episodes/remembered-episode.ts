import { z } from "zod";

/** What the user did with a remembered episode. */
export const REMEMBERED_STATES = ["downloaded", "hidden"] as const;

/** What the user did with a remembered episode: downloaded it, or hid it. */
export type RememberedState = (typeof REMEMBERED_STATES)[number];

/**
 * An episode the user downloaded or hid, kept for good so it never comes back as new, whichever source
 * it later shows up on.
 */
export interface RememberedEpisode {
  /** The episode's key (see `createEpisodeKey`). */
  key: string;
  state: RememberedState;
  /** The channel it was in, where it is also recognized on another source; null for a single link. */
  channelId: string | null;
  title: string;
  /** When it came out (ISO time), where known. */
  publishedAt: string | null;
  isPublishedAtApproximate: boolean;
  lengthSeconds: number | null;
  /** When it was downloaded or hidden (ISO time). */
  rememberedAt: string;
}

/** A stored remembered episode; one that can't be read is not valid. */
export const rememberedEpisodeSchema: z.ZodType<RememberedEpisode, unknown> = z.object({
  key: z.string().min(1),
  state: z.enum(REMEMBERED_STATES),
  channelId: z.string().nullable().catch(null),
  title: z.string().catch(""),
  publishedAt: z.string().nullable().catch(null),
  isPublishedAtApproximate: z.boolean().catch(false),
  lengthSeconds: z.number().nonnegative().nullable().catch(null),
  rememberedAt: z.string().catch(() => new Date(0).toISOString()),
});
