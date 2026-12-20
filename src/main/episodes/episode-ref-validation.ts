import { z } from "zod";
import type { EpisodeRef } from "@shared/episodes/channel-episode";

const episodeRefsSchema: z.ZodType<EpisodeRef[], unknown> = z.array(
  z.object({ channelId: z.string().min(1), episodeKey: z.string().min(1) }),
);

/** Returns the episodes a page's request names, checked; throws when the argument is not such a list. */
export function requireEpisodeRefs(value: unknown): EpisodeRef[] {
  return episodeRefsSchema.parse(value);
}
