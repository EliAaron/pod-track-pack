import { LayoutGrid, Plus } from "lucide-react";
import { cn } from "cn";
import type { ChannelOverview } from "@shared/channels/channels-ipc";
import { ChannelPicture } from "@/channels/channel-picture";
import { useChannelOverviews } from "@/channels/channels-status";
import { closeChannelPage, openChannelPage } from "@/channels/open-channel";
import { IconButton } from "@/components/icon-button";
import { WithTooltip } from "@/components/with-tooltip";
import { ChannelSourcesSign } from "./channel-sources-sign";

/** Props of `ChannelSideList`. */
interface ChannelSideListProps {
  /** The channel whose page shows beside the list. */
  openChannelId: string;
  /** False shows the pictures alone, each name as its tooltip (in a narrow window). */
  showsNames: boolean;
  /** Starts a new channel (the channel editor opens). */
  onAddChannel: () => void;
}

/**
 * The channels down the side of a channel's page, to go from one to another: each with its picture,
 * name, and number of new episodes, the shown one lit. Above them, buttons back to all the channels and
 * to add one. The list scrolls when it is long.
 */
export function ChannelSideList({ openChannelId, showsNames, onAddChannel }: ChannelSideListProps) {
  const overviews = useChannelOverviews();
  return (
    <nav
      aria-label="Channels"
      className={cn(
        "flex shrink-0 flex-col gap-2 border-r border-white/10 py-6 pr-3 pl-4",
        showsNames ? "w-60" : "w-auto",
      )}
    >
      <div className={cn("flex items-center gap-1", showsNames ? "justify-between" : "flex-col")}>
        <IconButton label="All channels" onClick={closeChannelPage}>
          <LayoutGrid />
        </IconButton>
        <IconButton label="Add channel" onClick={onAddChannel}>
          <Plus />
        </IconButton>
      </div>
      <div className="-mr-2 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-2 scheme-dark">
        {overviews.map((overview) => (
          <ChannelSideRow
            key={overview.channel.id}
            overview={overview}
            showsName={showsNames}
            isOpen={overview.channel.id === openChannelId}
          />
        ))}
      </div>
    </nav>
  );
}

/** Props of `ChannelSideRow`. */
interface ChannelSideRowProps {
  overview: ChannelOverview;
  showsName: boolean;
  isOpen: boolean;
}

/** One channel in the side list; a click shows its page. Lit while its page shows. */
function ChannelSideRow({ overview, showsName, isOpen }: ChannelSideRowProps) {
  const { channel, newEpisodeCount } = overview;
  return (
    // No tooltip (an undefined text) while the name itself shows
    <WithTooltip text={showsName ? undefined : channel.name}>
      <button
        type="button"
        aria-current={isOpen ? "page" : undefined}
        aria-label={showsName ? undefined : channel.name}
        onClick={() => openChannelPage(channel.id)}
        className={cn(
          "relative flex shrink-0 items-center gap-2.5 rounded-md p-1.5 text-left text-sm transition-colors duration-quick",
          isOpen
            ? "bg-white/15 text-foreground"
            : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
        )}
      >
        <ChannelPicture channel={channel} className="size-8 shrink-0 rounded-md" />
        {showsName && (
          <>
            <span dir="auto" className="min-w-0 flex-1 truncate">
              {channel.name}
            </span>
            <ChannelSourcesSign overview={overview} />
          </>
        )}
        {newEpisodeCount > 0 && (
          <NewEpisodeCount count={newEpisodeCount} isOverPicture={!showsName} />
        )}
      </button>
    </WithTooltip>
  );
}

/** The number of a channel's new episodes: at the row's end, or over its picture's corner. */
function NewEpisodeCount({ count, isOverPicture }: { count: number; isOverPicture: boolean }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full bg-sky-300/15 px-1.5 text-xs text-sky-100 tabular-nums",
        isOverPicture && "absolute top-0 right-0 bg-sky-900",
      )}
    >
      {count}
    </span>
  );
}
