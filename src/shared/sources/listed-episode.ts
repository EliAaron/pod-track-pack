/** What form an episode has on its source: a regular one, a short clip, or a finished live broadcast. */
export const EPISODE_FORMS = ["regular", "short", "liveBroadcast"] as const;

/** What form an episode has on its source. */
export type EpisodeForm = (typeof EPISODE_FORMS)[number];

/** An episode as a source lists it. */
export interface ListedEpisode {
  /** The source's own id for it (a video's id, a feed entry's id), the same on every listing. */
  id: string;
  title: string;
  /** When it came out (ISO time); null when the source doesn't say. */
  publishedAt: string | null;
  /** True when the source gave the time only roughly (e.g. "3 weeks ago"). */
  isPublishedAtApproximate: boolean;
  /** Null when the source states no length. */
  lengthSeconds: number | null;
  /** The sound file's size as the source states it; null when it doesn't. */
  sizeBytes: number | null;
  /** The sound file's address, where the source gives one (a podcast feed does). */
  mediaUrl: string | null;
  /** The episode's own page. */
  pageUrl: string | null;
  form: EpisodeForm;
}
