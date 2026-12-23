import { Download as DownloadIcon, FolderOpen, Pause, Play } from "lucide-react";
import {
  isDownloadPausable,
  isDownloadUnfinished,
  type Download,
} from "@shared/downloads/download";
import { EmptyNote } from "@/components/empty-note";
import { ScreenPage } from "@/components/screen-page";
import { Button } from "@/components/ui/button";
import {
  summarizeDownloads,
  useDownloads,
  type DownloadsSummary,
} from "@/downloads/downloads-status";
import { runDownloadRequest } from "@/downloads/run-download-request";
import { useAppFolders } from "@/folders/app-folders";
import { HeldDownloadsNotice } from "@/held-downloads/held-downloads-notice";
import { useActiveMainWindowScreen } from "@/main-window-state/main-window-screens";
import { clearEndedDownloads, continueAllDownloads, pauseAllDownloads } from "@/platform/downloads";
import { openFolder } from "@/platform/folders";
import { TrafficGraph } from "@/traffic-graph/traffic-graph";
import { DownloadRow } from "./download-row";

/**
 * The Downloads screen: every download on the list with its progress, each to be paused, cancelled, or
 * tried again, or all of them together; the network traffic of the last two minutes; and the folder the
 * finished files wait in.
 */
export function DownloadsScreen() {
  const downloads = useDownloads();
  const isShown = useActiveMainWindowScreen() === "downloads";
  const summary = summarizeDownloads(downloads);

  return (
    <ScreenPage
      title="Downloads"
      subtitle={describeSummary(summary, downloads.length)}
      actions={<DownloadsScreenButtons downloads={downloads} pausedCount={summary.pausedCount} />}
      contentClassName="gap-3 overflow-y-auto pr-1"
    >
      <TrafficGraph isShown={isShown} />
      <HeldDownloadsNotice />
      {downloads.length === 0 ? (
        <EmptyNote icon={DownloadIcon} title="No downloads">
          Downloads and their progress appear here.
        </EmptyNote>
      ) : (
        <ul className="shrink-0 overflow-hidden rounded-lg border border-white/10">
          {downloads.map((download) => (
            <DownloadRow key={download.id} download={download} />
          ))}
        </ul>
      )}
    </ScreenPage>
  );
}

/** Props of `DownloadsScreenButtons`. */
interface DownloadsScreenButtonsProps {
  downloads: readonly Download[];
  pausedCount: number;
}

/** What can be done with all the downloads: Pause all, Continue all, Open folder, and Clear ended. */
function DownloadsScreenButtons({ downloads, pausedCount }: DownloadsScreenButtonsProps) {
  const hasEndedDownloads = downloads.some((download) => !isDownloadUnfinished(download));
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        disabled={!downloads.some(isDownloadPausable)}
        onClick={() => runDownloadRequest(pauseAllDownloads())}
      >
        <Pause />
        Pause all
      </Button>
      <Button
        variant="secondary"
        size="sm"
        disabled={pausedCount === 0}
        onClick={() => runDownloadRequest(continueAllDownloads())}
      >
        <Play />
        Continue all
      </Button>
      <OpenWaitingFolderButton />
      <Button
        variant="secondary"
        size="sm"
        disabled={!hasEndedDownloads}
        onClick={() => runDownloadRequest(clearEndedDownloads())}
      >
        Clear ended
      </Button>
    </>
  );
}

/** Writes how the downloads stand together, e.g. "2 active · 1 failed"; nothing while there are none. */
function describeSummary(summary: DownloadsSummary, downloadCount: number): string {
  if (downloadCount === 0) {
    return "";
  }
  const parts = [
    ...(summary.activeCount > 0 ? [`${summary.activeCount} active`] : []),
    ...(summary.pausedCount > 0 ? [`${summary.pausedCount} paused`] : []),
    ...(summary.heldCount > 0 ? [`${summary.heldCount} on hold`] : []),
    ...(summary.failedCount > 0 ? [`${summary.failedCount} failed`] : []),
  ];
  return parts.length === 0 ? "All done" : parts.join(" · ");
}

/** Shows the folder that finished files wait in, in Windows Explorer. */
function OpenWaitingFolderButton() {
  const waitingFolderPath = useAppFolders()?.waitingFolderPath;
  const open = () => {
    if (waitingFolderPath !== undefined) {
      openFolder(waitingFolderPath).catch((error: unknown) =>
        console.error("Could not open the folder.", error),
      );
    }
  };
  return (
    <Button variant="secondary" size="sm" disabled={waitingFolderPath === undefined} onClick={open}>
      <FolderOpen />
      Open folder
    </Button>
  );
}
