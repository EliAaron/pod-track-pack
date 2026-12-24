import { Plus } from "lucide-react";
import type { SourcePreview } from "@shared/channels/channels-ipc";
import { SOURCE_KINDS } from "@shared/sources/source-kinds";
import { CoverPicture } from "@/components/cover-picture";
import { Button } from "@/components/ui/button";
import { EpisodeDate, LinkedEpisodeTitle } from "@/episodes/episode-cells";
import { formatCount } from "@/format/formats";

/** How many of the found source's latest episodes show. */
const SHOWN_EPISODE_COUNT = 4;

/** Props of `FoundSourceCard`. */
interface FoundSourceCardProps {
  preview: SourcePreview;
  /** True when the channel has this source already: it can't be added again. */
  isOnChannelAlready: boolean;
  onAdd: () => void;
}

/**
 * The source that a pasted link leads to, shown before it is added: its picture, name, kind, and latest
 * episodes, with the button that adds it.
 */
export function FoundSourceCard({ preview, isOnChannelAlready, onAdd }: FoundSourceCardProps) {
  const { source, episodes, linkedEpisodeId } = preview;
  return (
    <div className="flex animate-in flex-col gap-2 rounded-lg border border-sky-300/25 bg-sky-300/5 p-3 duration-standard fade-in">
      <div className="flex items-center gap-3">
        <CoverPicture pictureUrl={source.pictureUrl} className="size-12 rounded-md" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span dir="auto" className="truncate font-medium">
            {source.name}
          </span>
          <span className="text-xs text-muted-foreground">
            {SOURCE_KINDS[source.kindId].label} · {formatCount(episodes.length, "episode")}
            {linkedEpisodeId !== null && " · the show of the linked episode"}
          </span>
        </span>
        <Button size="sm" disabled={isOnChannelAlready} onClick={onAdd}>
          <Plus />
          Add source
        </Button>
      </div>
      {isOnChannelAlready && (
        <p className="text-xs text-amber-300">Already added to this channel.</p>
      )}
      <ul className="flex flex-col gap-0.5 text-xs">
        {episodes.slice(0, SHOWN_EPISODE_COUNT).map((episode) => (
          <li key={episode.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
            <LinkedEpisodeTitle title={episode.title} pageUrl={episode.pageUrl} />
            <EpisodeDate
              publishedAt={episode.publishedAt}
              isApproximate={episode.isPublishedAtApproximate}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
