import { LoaderCircle, TriangleAlert } from "lucide-react";
import type { ChannelOverview } from "@shared/channels/channels-ipc";
import { isolateDirection } from "@shared/text/text-direction";
import { WithTooltip } from "@/components/with-tooltip";

/**
 * A small sign after a channel's name: a turning circle while its sources are asked, or a warning when
 * some couldn't be reached at the last check (the reasons on hover). Nothing otherwise.
 */
export function ChannelSourcesSign({ overview }: { overview: ChannelOverview }) {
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
      <span role="img" aria-label="Some sources are unreachable" className="shrink-0">
        <TriangleAlert className="size-3.5 text-amber-300" />
      </span>
    </WithTooltip>
  );
}
