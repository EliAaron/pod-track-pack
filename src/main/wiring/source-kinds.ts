import { join } from "node:path";
import type { HelperProgramProvider } from "../helper-programs/helper-program-provider";
import { createApplePodcastsKind } from "../sources/apple-podcasts/apple-podcasts-kind";
import { createKolelKind } from "../sources/kolel/kolel-kind";
import { createPodcastAddictKind } from "../sources/podcast-addict/podcast-addict-kind";
import { createPodcastFeedKind } from "../sources/podcast-feed/podcast-feed-kind";
import { SourceKinds } from "../sources/source-kinds";
import { createYoutubeKind } from "../sources/youtube/youtube-kind";

/** The folder, in the app's data folder, that yt-dlp keeps what it can use again in. */
const YT_DLP_CACHE_FOLDER_NAME = "yt-dlp-cache";

/** What the kinds of source work with. */
interface SourceKindsDependencies {
  /** Gives yt-dlp and ffmpeg to the kind that runs them. */
  helperPrograms: HelperProgramProvider;
  /** The app's data folder. */
  appDataPath: string;
  /** True where what YouTube refused may be tried again with Firefox's sign-in (a setting). */
  isYoutubeSignInAllowed: () => boolean;
}

/**
 * Creates every kind of source, in the order they are asked about a pasted link: those that know their own
 * links, and last the podcast feed, which takes every address. A new kind is added here, and to
 * `SOURCE_KINDS`, which says what the pages know about it.
 */
export function createSourceKinds(dependencies: SourceKindsDependencies): SourceKinds {
  return new SourceKinds([
    createYoutubeKind({
      helperPrograms: dependencies.helperPrograms,
      cacheFolderPath: join(dependencies.appDataPath, YT_DLP_CACHE_FOLDER_NAME),
      isSignInAllowed: dependencies.isYoutubeSignInAllowed,
    }),
    createApplePodcastsKind(),
    createPodcastAddictKind(),
    createKolelKind(),
    createPodcastFeedKind(),
  ]);
}
