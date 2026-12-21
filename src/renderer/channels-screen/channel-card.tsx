import { getChannelTagName } from "@shared/channels/channel";
import type { ChannelOverview } from "@shared/channels/channels-ipc";
import { ChannelPicture } from "@/channels/channel-picture";
import { describeChannel } from "@/channels/channel-summary";
import { ChannelSourcesSign } from "./channel-sources-sign";

/** Props of `ChannelCard`. */
interface ChannelCardProps {
  overview: ChannelOverview;
  /** Shows the channel's page. */
  onOpen: () => void;
}

/**
 * One channel in the list of channels: its picture, name, album, a line of its settings, and its number
 * of new episodes. A click shows its page.
 */
export function ChannelCard({ overview, onOpen }: ChannelCardProps) {
  const { channel, newEpisodeCount } = overview;
  const tagName = getChannelTagName(channel);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-w-0 animate-in items-center gap-3 rounded-lg border border-white/10 bg-white/5 p-3 text-left transition-colors duration-standard fade-in hover:bg-white/10"
    >
      <ChannelPicture channel={channel} className="size-16 rounded-lg" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <span dir="auto" className="truncate font-medium">
            {channel.name}
          </span>
          <ChannelSourcesSign overview={overview} />
        </span>
        {tagName !== channel.name.trim() && (
          <span className="truncate text-xs text-muted-foreground">
            Album: <bdi>{tagName}</bdi>
          </span>
        )}
        <span className="truncate text-xs text-muted-foreground">{describeChannel(channel)}</span>
      </span>
      {newEpisodeCount > 0 && (
        <span className="shrink-0 rounded-full bg-sky-300/15 px-2.5 py-0.5 text-xs whitespace-nowrap text-sky-100">
          {newEpisodeCount} new
        </span>
      )}
    </button>
  );
}
