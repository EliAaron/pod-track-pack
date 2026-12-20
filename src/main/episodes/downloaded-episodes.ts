import type { FinishedSoundDownload } from "../downloads/sound-download-request";
import type { RememberedEpisodeStore } from "../stores/remembered-episode-store";

/**
 * Remembers an episode whose download has finished, for good, so it never comes back as new. Its time is
 * the exact one where downloading told it, which is then no longer a rough one.
 */
export function rememberDownloadedEpisode(
  rememberedEpisodeStore: RememberedEpisodeStore,
  { request, publishedAt }: FinishedSoundDownload,
): void {
  const isListedTime = publishedAt === request.episode.publishedAt;
  rememberedEpisodeStore.remember([
    {
      key: request.episodeKey,
      state: "downloaded",
      channelId: request.channelId,
      title: request.episode.title,
      publishedAt,
      isPublishedAtApproximate: isListedTime && request.episode.isPublishedAtApproximate,
      lengthSeconds: request.episode.lengthSeconds,
      rememberedAt: new Date().toISOString(),
    },
  ]);
}
