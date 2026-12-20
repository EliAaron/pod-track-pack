import { ArrowLeft, Pencil, TriangleAlert } from "lucide-react";
import { getChannelTagName } from "@shared/channels/channel";
import type { ChannelOverview } from "@shared/channels/channels-ipc";
import { ChannelPicture } from "@/channels/channel-picture";
import { describeChannel } from "@/channels/channel-summary";
import { closeChannelPage } from "@/channels/open-channel";
import { IconButton } from "@/components/icon-button";
import { ScreenPage } from "@/components/screen-page";
import { Button } from "@/components/ui/button";
import { CheckButton } from "@/episodes/check-button";
import { checkChannelSources } from "@/platform/episodes";
import { ChannelEpisodes } from "./channel-episodes";

/** Props of `ChannelPage`. */
interface ChannelPageProps {
  overview: ChannelOverview;
  /** Opens the channel editor for this channel. */
  onEdit: () => void;
}

/**
 * One channel's page: its picture, name, and settings in a line, the buttons to check its sources and to
 * edit it, and everything on it that passes its filters.
 */
export function ChannelPage({ overview, onEdit }: ChannelPageProps) {
  const { channel } = overview;
  const isBeingChecked = Object.values(overview.sourceStates).some((state) => state.isBeingChecked);
  return (
    <ScreenPage
      title={<ChannelPageTitle overview={overview} />}
      subtitle={
        <>
          Album &quot;<bdi>{getChannelTagName(channel)}</bdi>&quot;, {describeChannel(channel)}
        </>
      }
      actions={
        <>
          <CheckButton
            label="Check"
            isChecking={isBeingChecked}
            onCheck={() => checkChannelSources(channel.id)}
          />
          <Button variant="secondary" size="sm" onClick={onEdit}>
            <Pencil />
            Edit
          </Button>
        </>
      }
      contentClassName="gap-3"
    >
      <ChannelSourceFailures overview={overview} />
      <ChannelEpisodes key={channel.id} channelId={channel.id} isBeingChecked={isBeingChecked} />
    </ScreenPage>
  );
}

/** The page's name: a button back to the list of channels, the channel's picture, and its name. */
function ChannelPageTitle({ overview }: { overview: ChannelOverview }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <IconButton label="Back to the channels" onClick={closeChannelPage}>
        <ArrowLeft />
      </IconButton>
      <ChannelPicture channel={overview.channel} className="size-8 rounded-md" />
      <span dir="auto" className="truncate">
        {overview.channel.name}
      </span>
    </span>
  );
}

/** Names the channel's sources that couldn't be reached at the last check; nothing while all answered. */
function ChannelSourceFailures({ overview }: { overview: ChannelOverview }) {
  const failures = overview.channel.sources.flatMap((source) => {
    const reason = overview.sourceStates[source.id]?.failureReason;
    return reason ? [{ sourceId: source.id, sourceName: source.name, reason }] : [];
  });
  if (failures.length === 0) {
    return null;
  }
  return (
    <ul
      role="alert"
      className="flex shrink-0 animate-in flex-col gap-1 rounded-lg border border-amber-300/20 bg-amber-300/5 px-3 py-2 text-sm duration-standard fade-in"
    >
      {failures.map((failure) => (
        <li key={failure.sourceId} className="flex items-start gap-2">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-300" />
          <span className="text-muted-foreground">
            <span dir="auto" className="text-foreground">
              {failure.sourceName}
            </span>
            {": "}
            {failure.reason}
          </span>
        </li>
      ))}
    </ul>
  );
}
