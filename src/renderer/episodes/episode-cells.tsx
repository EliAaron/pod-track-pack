import { cn } from "cn";
import type { ChannelEpisode, EpisodeMark } from "@shared/episodes/channel-episode";
import { SOURCE_KINDS } from "@shared/sources/source-kinds";
import { isolateDirection } from "@shared/text/text-direction";
import { useChannelOverview } from "@/channels/channels-status";
import { PageLinkButtons } from "@/components/page-link-buttons";
import { WithTooltip } from "@/components/with-tooltip";
import { DownloadControlButtons } from "@/downloads/download-control-buttons";
import { DownloadStateNote } from "@/downloads/download-state-note";
import { useEpisodeSoundDownload } from "@/downloads/downloads-status";
import { formatDate, formatLength, formatSize } from "@/format/formats";

// What a list of episodes shows of one episode, the same on the What's new screen and on a channel's page.

/** An episode's title in its own direction (Hebrew right to left), cut off with "…" and in full on hover. */
export function EpisodeTitle({ title }: { title: string }) {
  return (
    <WithTooltip text={title} isShownOnlyWhenCutOff>
      <span dir="auto" className="block truncate">
        {title}
      </span>
    </WithTooltip>
  );
}

/** Props of `LinkedEpisodeTitle`. */
interface LinkedEpisodeTitleProps {
  title: string;
  /** The episode's page; null where it isn't known. */
  pageUrl: string | null;
}

/** An episode's title (see `EpisodeTitle`), and before it the buttons of its page's link. */
export function LinkedEpisodeTitle({ title, pageUrl }: LinkedEpisodeTitleProps) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <PageLinkButtons url={pageUrl} size="small" />
      <span className="min-w-0 flex-1">
        <EpisodeTitle title={title} />
      </span>
    </span>
  );
}

/** Props of `EpisodeDate`. */
interface EpisodeDateProps {
  /** When the episode came out (ISO time); null when not known. */
  publishedAt: string | null;
  /** True when the time is known only roughly. */
  isApproximate: boolean;
}

/** The day an episode came out; "~" before a rough one, a dash when it isn't known. */
export function EpisodeDate({ publishedAt, isApproximate }: EpisodeDateProps) {
  if (publishedAt === null) {
    return <span className="text-muted-foreground">-</span>;
  }
  return (
    <WithTooltip text={isApproximate ? "Approximate date" : undefined}>
      <span className="whitespace-nowrap text-muted-foreground tabular-nums">
        {isApproximate && "~"}
        {formatDate(publishedAt)}
      </span>
    </WithTooltip>
  );
}

/** An episode's length, or "length unknown" where its source states none. */
export function EpisodeLength({ lengthSeconds }: { lengthSeconds: number | null }) {
  if (lengthSeconds === null) {
    return (
      <WithTooltip text="The source gives no length. The length filter doesn't apply.">
        <span className="text-xs whitespace-nowrap text-muted-foreground/70">length unknown</span>
      </WithTooltip>
    );
  }
  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {formatLength(lengthSeconds)}
    </span>
  );
}

/** The size an episode's MP3 file is expected to have; a dash when it can't be estimated. */
export function EpisodeSize({ sizeBytes }: { sizeBytes: number | null }) {
  return (
    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
      {sizeBytes === null ? "-" : formatSize(sizeBytes)}
    </span>
  );
}

/**
 * The kinds of the sources that have an episode (e.g. "Apple Podcasts, YouTube"), the first being the one
 * it is downloaded from; the sources' own names on hover.
 */
export function EpisodeSources({ episode }: { episode: ChannelEpisode }) {
  const sources = useChannelOverview(episode.channelId)?.channel.sources ?? [];
  const episodeSources = episode.sourceIds.flatMap(
    (sourceId) => sources.find((source) => source.id === sourceId) ?? [],
  );
  const kindLabels = [
    ...new Set(episodeSources.map((source) => SOURCE_KINDS[source.kindId].label)),
  ];
  const sourceNames = episodeSources
    .map((source) => `${isolateDirection(source.name)} (${SOURCE_KINDS[source.kindId].label})`)
    .join("\n");
  return (
    <WithTooltip text={sourceNames === "" ? undefined : sourceNames}>
      <span className="block truncate text-muted-foreground">{kindLabels.join(", ")}</span>
    </WithTooltip>
  );
}

const MARK_LABELS: Readonly<Record<EpisodeMark, string>> = {
  new: "New",
  downloaded: "Downloaded",
  hidden: "Hidden",
  older: "Older",
};

const MARK_CLASS_NAMES: Readonly<Record<EpisodeMark, string>> = {
  new: "bg-sky-300/15 text-sky-100",
  downloaded: "bg-emerald-400/15 text-emerald-200",
  hidden: "bg-white/5 text-muted-foreground",
  older: "bg-white/5 text-muted-foreground",
};

/** How an episode stands on its channel, as a small colored word. */
function EpisodeMarkBadge({ mark }: { mark: EpisodeMark }) {
  return (
    <span
      key={mark}
      className={cn(
        "animate-in rounded-full px-2 py-0.5 text-xs whitespace-nowrap duration-standard fade-in",
        MARK_CLASS_NAMES[mark],
      )}
    >
      {MARK_LABELS[mark]}
    </span>
  );
}

/** Props of `EpisodeState`. */
interface EpisodeStateProps {
  episode: ChannelEpisode;
  /** False leaves the mark out where every episode of the list has the same one (the What's new screen). */
  showsMark?: boolean;
}

/**
 * How an episode stands: its download, with Pause, Continue, and Cancel, while one is on the list or has
 * failed, otherwise its mark.
 */
export function EpisodeState({ episode, showsMark = true }: EpisodeStateProps) {
  const download = useEpisodeSoundDownload({
    channelId: episode.channelId,
    episodeKey: episode.key,
  });
  // A finished download shows as the episode's mark, a cancelled one as if it was never asked for
  if (download && download.state !== "finished" && download.state !== "cancelled") {
    return (
      <span className="flex items-center justify-between gap-1.5">
        <DownloadStateNote download={download} />
        <DownloadControlButtons download={download} size="small" />
      </span>
    );
  }
  return showsMark ? <EpisodeMarkBadge mark={episode.mark} /> : null;
}
