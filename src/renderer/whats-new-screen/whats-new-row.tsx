import { memo } from "react";
import { cn } from "cn";
import type { ChannelEpisode } from "@shared/episodes/channel-episode";
import { Checkbox } from "@/components/ui/checkbox";
import {
  EpisodeDate,
  EpisodeLength,
  EpisodeSize,
  EpisodeSources,
  EpisodeState,
  LinkedEpisodeTitle,
} from "@/episodes/episode-cells";

/**
 * The row's columns: the tick box, the title (which takes the room the others leave), date, length, and
 * how its download stands; in a wider window the size too, and in a wide one the sources, after the title.
 */
const ROW_COLUMNS_CLASS_NAME =
  "grid-cols-[auto_minmax(0,1fr)_7.5rem_6.5rem_11.5rem] @2xl:grid-cols-[auto_minmax(0,1fr)_7.5rem_6.5rem_4.5rem_11.5rem] @4xl:grid-cols-[auto_minmax(0,1fr)_11rem_7.5rem_6.5rem_4.5rem_11.5rem]";

/** Props of `WhatsNewRow`. */
interface WhatsNewRowProps {
  episode: ChannelEpisode;
  /** The key the screen ticks this episode by. */
  tickKey: string;
  isTicked: boolean;
  onToggleTicked: (tickKey: string) => void;
}

/**
 * One new episode: its tick box, the button that copies its page's link, title, sources, date, length, estimated size, and its download once one
 * was asked for. A click anywhere on the row ticks it.
 */
function WhatsNewRow({ episode, tickKey, isTicked, onToggleTicked }: WhatsNewRowProps) {
  return (
    <label
      className={cn(
        "grid cursor-pointer items-center gap-x-3 border-t border-white/5 px-3 py-1.5 text-sm transition-colors",
        ROW_COLUMNS_CLASS_NAME,
        isTicked ? "bg-sky-300/10" : "hover:bg-white/5",
      )}
    >
      <Checkbox checked={isTicked} onCheckedChange={() => onToggleTicked(tickKey)} />
      <LinkedEpisodeTitle title={episode.title} pageUrl={episode.pageUrl} />
      <span className="hidden min-w-0 @4xl:block">
        <EpisodeSources episode={episode} />
      </span>
      <EpisodeDate
        publishedAt={episode.publishedAt}
        isApproximate={episode.isPublishedAtApproximate}
      />
      <EpisodeLength lengthSeconds={episode.lengthSeconds} />
      <span className="hidden @2xl:block">
        <EpisodeSize sizeBytes={episode.estimatedSizeBytes} />
      </span>
      <EpisodeState episode={episode} showsMark={false} />
    </label>
  );
}

/** `WhatsNewRow`, drawn again only when its own episode or tick changes. */
export const MemoizedWhatsNewRow = memo(WhatsNewRow);
