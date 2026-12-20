import { useMemo } from "react";
import { getChannelTagName, type Channel } from "@shared/channels/channel";
import type { WhatsNewGroup } from "@shared/episodes/episodes-ipc";
import { ChannelPicture } from "@/channels/channel-picture";
import { useChannelOverview } from "@/channels/channels-status";
import { openChannelPage } from "@/channels/open-channel";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import { WithTooltip } from "@/components/with-tooltip";
import { createEpisodeTickKey } from "@/episodes/episode-tick-key";
import { formatCount } from "@/format/formats";
import { MemoizedWhatsNewRow } from "./whats-new-row";

/** Props of `WhatsNewGroupSection`. */
interface WhatsNewGroupSectionProps {
  /** One channel's new episodes, newest first. */
  group: WhatsNewGroup;
  /** The ticked episodes of the whole screen, by tick key (see `createEpisodeTickKey`). */
  tickedKeys: ReadonlySet<string>;
  onSetTicked: (tickKeys: readonly string[], isTicked: boolean) => void;
  onToggleTicked: (tickKey: string) => void;
}

/**
 * One channel's new episodes: a heading with the channel's picture and name (a click shows its page) and
 * a box that ticks all of its episodes, then a row per episode.
 */
export function WhatsNewGroupSection({
  group,
  tickedKeys,
  onSetTicked,
  onToggleTicked,
}: WhatsNewGroupSectionProps) {
  const channel = useChannelOverview(group.channelId)?.channel;
  const tickKeys = useMemo(() => group.episodes.map(createEpisodeTickKey), [group.episodes]);
  const tickedCount = tickKeys.filter((tickKey) => tickedKeys.has(tickKey)).length;

  return (
    <section className="shrink-0 overflow-hidden rounded-lg border border-white/10">
      <header className="flex items-center gap-3 bg-white/5 px-3 py-2">
        <TickAllCheckbox
          label={`All new episodes of ${channel?.name ?? ""}`}
          showsLabel={false}
          tickedCount={tickedCount}
          totalCount={tickKeys.length}
          onChange={(isTicked) => onSetTicked(tickKeys, isTicked)}
        />
        <ChannelPicture channel={channel} className="size-7 rounded-md" />
        <GroupChannelNote group={group} channel={channel} />
      </header>
      {group.episodes.map((episode, index) => (
        <MemoizedWhatsNewRow
          key={episode.key}
          episode={episode}
          tickKey={tickKeys[index] ?? ""}
          isTicked={tickedKeys.has(tickKeys[index] ?? "")}
          onToggleTicked={onToggleTicked}
        />
      ))}
    </section>
  );
}

/** Props of `GroupChannelNote`. */
interface GroupChannelNoteProps {
  group: WhatsNewGroup;
  /** The group's channel; undefined while the channels haven't arrived. */
  channel: Channel | undefined;
}

/** A group's channel in its heading: its name (a click shows its page), then how many are new and its album. */
function GroupChannelNote({ group, channel }: GroupChannelNoteProps) {
  return (
    <>
      <WithTooltip text="Show this channel's page">
        <button
          type="button"
          dir="auto"
          onClick={() => openChannelPage(group.channelId)}
          className="min-w-0 truncate text-sm font-medium transition-colors hover:text-sky-200"
        >
          {channel?.name ?? ""}
        </button>
      </WithTooltip>
      <span className="text-xs whitespace-nowrap text-muted-foreground">
        {formatCount(group.episodes.length, "new episode")}
        {channel && (
          <>
            {" - album "}&quot;<bdi>{getChannelTagName(channel)}</bdi>&quot;
          </>
        )}
      </span>
    </>
  );
}
