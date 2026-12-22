import { Podcast, Sparkles } from "lucide-react";
import type { WhatsNewStatus } from "@shared/episodes/episodes-ipc";
import { useChannelOverviews, useHaveChannelsArrived } from "@/channels/channels-status";
import { EmptyNote } from "@/components/empty-note";
import { ScreenPage } from "@/components/screen-page";
import { Button } from "@/components/ui/button";
import { CheckButton } from "@/episodes/check-button";
import { useHasWhatsNewArrived, useWhatsNewStatus } from "@/episodes/whats-new-status";
import { formatTimeAgo } from "@/format/formats";
import { HeldDownloadsNotice } from "@/held-downloads/held-downloads-notice";
import { useNow } from "@/hooks/use-now";
import { showMainWindowScreen } from "@/main-window-state/main-window-screens";
import { checkAllSources } from "@/platform/episodes";
import { SourceFailuresNote } from "./source-failures-note";
import { WhatsNewList } from "./whats-new-list";

/** How often the time since the last check is written again. */
const LAST_CHECK_RENEWAL_MILLISECONDS = 30_000;

/**
 * The What's new screen: every new episode of every channel, grouped by channel, to be ticked and then
 * downloaded or hidden; Check now asks all sources again.
 */
export function WhatsNewScreen() {
  const status = useWhatsNewStatus();
  const hasArrived = useHasWhatsNewArrived();
  return (
    <ScreenPage
      title="What's new"
      subtitle={<LastCheckNote status={status} />}
      actions={
        <CheckButton label="Check now" isChecking={status.isChecking} onCheck={checkAllSources} />
      }
      contentClassName="gap-3"
    >
      <HeldDownloadsNotice />
      <SourceFailuresNote failures={status.failures} />
      {hasArrived && <WhatsNewContent status={status} />}
    </ScreenPage>
  );
}

/** When the sources last answered, or that they are being asked now. */
function LastCheckNote({ status }: { status: WhatsNewStatus }) {
  const now = useNow(LAST_CHECK_RENEWAL_MILLISECONDS);
  if (status.isChecking) {
    return <span className="animate-pulse">Checking the sources</span>;
  }
  return status.lastCheckedAt === null
    ? "Not checked yet"
    : `Checked ${formatTimeAgo(status.lastCheckedAt, now)}`;
}

/** The new episodes, or a note while there are none (or no channels yet). */
function WhatsNewContent({ status }: { status: WhatsNewStatus }) {
  const hasChannels = useChannelOverviews().length > 0;
  const haveChannelsArrived = useHaveChannelsArrived();
  if (!haveChannelsArrived) {
    return null;
  }
  if (!hasChannels) {
    return (
      <EmptyNote icon={Podcast} title="No channels yet">
        A channel is your own named group of sources, e.g. News or Health. Add one, and its new
        episodes show here.
        <Button variant="secondary" size="sm" onClick={() => showMainWindowScreen("channels")}>
          Go to Channels
        </Button>
      </EmptyNote>
    );
  }
  if (status.groups.length === 0) {
    return (
      <EmptyNote icon={Sparkles} title="Nothing new">
        {status.isChecking
          ? "The sources are being asked."
          : "No new episodes on your channels. Earlier ones are on each channel's page."}
      </EmptyNote>
    );
  }
  return <WhatsNewList groups={status.groups} />;
}
