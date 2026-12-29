import type { Channel } from "@shared/channels/channel";
import { ChannelPicture } from "@/channels/channel-picture";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import { Checkbox } from "@/components/ui/checkbox";
import { WithTooltip } from "@/components/with-tooltip";

/** Props of `ChannelTickList`. */
interface ChannelTickListProps {
  channels: readonly Channel[];
  /** The ids of the ticked channels. */
  tickedIds: ReadonlySet<string>;
  /** The ids of the ticked channels that stay ticked. */
  lockedIds?: ReadonlySet<string>;
  /** Why these stay ticked, for their tooltip. */
  lockReason?: string;
  onChange: (tickedIds: ReadonlySet<string>) => void;
}

const NO_IDS: ReadonlySet<string> = new Set();

/**
 * The channels to tick, each with its picture and name, under a box that ticks all of them. The list scrolls
 * when it is long.
 */
export function ChannelTickList({
  channels,
  tickedIds,
  lockedIds = NO_IDS,
  lockReason,
  onChange,
}: ChannelTickListProps) {
  const setTicked = (channelIds: readonly string[], isTicked: boolean) => {
    const otherIds = [...tickedIds].filter((id) => lockedIds.has(id) || !channelIds.includes(id));
    onChange(new Set(isTicked ? [...otherIds, ...channelIds] : otherIds));
  };
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <TickAllCheckbox
        label="All channels"
        tickedCount={channels.filter(({ id }) => tickedIds.has(id)).length}
        totalCount={channels.length}
        onChange={(isTicked) =>
          setTicked(
            channels.map(({ id }) => id),
            isTicked,
          )
        }
      />
      <div className="-mx-2 flex min-h-0 flex-col overflow-y-auto scheme-dark">
        {channels.map((channel) => (
          <ChannelTickRow
            key={channel.id}
            channel={channel}
            isTicked={tickedIds.has(channel.id)}
            lockReason={lockedIds.has(channel.id) ? lockReason : undefined}
            onChange={(isTicked) => setTicked([channel.id], isTicked)}
          />
        ))}
      </div>
    </div>
  );
}

/** Props of `ChannelTickRow`. */
interface ChannelTickRowProps {
  channel: Channel;
  isTicked: boolean;
  /** Why the channel stays ticked; undefined while its tick can be changed. */
  lockReason: string | undefined;
  onChange: (isTicked: boolean) => void;
}

/** One channel of the list; a click anywhere on it ticks or unticks it. */
function ChannelTickRow({ channel, isTicked, lockReason, onChange }: ChannelTickRowProps) {
  return (
    <WithTooltip text={lockReason}>
      <label className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-white/5 has-disabled:cursor-default">
        <Checkbox
          checked={isTicked}
          disabled={lockReason !== undefined}
          onCheckedChange={(checkedState) => onChange(checkedState === true)}
        />
        <ChannelPicture channel={channel} className="size-7 shrink-0 rounded-md" />
        <span dir="auto" className="min-w-0 flex-1 truncate text-left">
          {channel.name}
        </span>
      </label>
    </WithTooltip>
  );
}
