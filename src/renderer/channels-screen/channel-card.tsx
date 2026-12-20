import { LoaderCircle, TriangleAlert } from "lucide-react";
import { getChannelTagName } from "@shared/channels/channel";
import type { ChannelOverview } from "@shared/channels/channels-ipc";
import { ChannelPicture } from "@/channels/channel-picture";
import { describeChannel } from "@/channels/channel-summary";
import { WithTooltip } from "@/components/with-tooltip";
import { isolateDirection } from "@/format/text-direction";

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

/**
 * A small sign after a channel's name: a turning circle while its sources are asked, or a warning when
 * some couldn't be reached at the last check (the reasons on hover). Nothing otherwise.
 */
function ChannelSourcesSign({ overview }: { overview: ChannelOverview }) {
  const sourceStates = Object.values(overview.sourceStates);
  if (sourceStates.some((state) => state.isBeingChecked)) {
    return <LoaderCircle className="size-3.5 shrink-0 animate-spin text-muted-foreground" />;
  }
  const failureReasons = overview.channel.sources.flatMap((source) => {
    const reason = overview.sourceStates[source.id]?.failureReason;
    return reason ? [`${isolateDirection(source.name)}: ${reason}`] : [];
  });
  if (failureReasons.length === 0) {
    return null;
  }
  return (
    <WithTooltip text={failureReasons.join("\n")}>
      <span role="img" aria-label="Some sources couldn't be reached" className="shrink-0">
        <TriangleAlert className="size-3.5 text-amber-300" />
      </span>
    </WithTooltip>
  );
}
