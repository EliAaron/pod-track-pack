import { Download, FolderOpen } from "lucide-react";
import { isDownloadActive } from "@shared/downloads/download";
import { EmptyNote } from "@/components/empty-note";
import { ScreenPage } from "@/components/screen-page";
import { Button } from "@/components/ui/button";
import {
  summarizeDownloads,
  useDownloads,
  type DownloadsSummary,
} from "@/downloads/downloads-status";
import { useAppFolders } from "@/folders/app-folders";
import { HeldDownloadsNotice } from "@/held-downloads/held-downloads-notice";
import { clearEndedDownloads } from "@/platform/downloads";
import { openFolder } from "@/platform/folders";
import { DownloadRow } from "./download-row";
import { DownloadTrafficNote } from "./download-traffic-note";

/**
 * The Downloads screen: every download of this run of the app with its progress, each to be cancelled
 * or tried again, how fast they fetch (with a graph of the last minute), and the folder the finished
 * files wait in.
 */
export function DownloadsScreen() {
  const downloads = useDownloads();
  const hasEndedDownloads = downloads.some((download) => !isDownloadActive(download));
  const clearEnded = () => {
    clearEndedDownloads().catch((error: unknown) =>
      console.error("Could not clear the ended downloads.", error),
    );
  };

  return (
    <ScreenPage
      title="Downloads"
      subtitle={describeSummary(summarizeDownloads(downloads), downloads.length)}
      actions={
        <>
          <DownloadTrafficNote />
          <OpenWaitingFolderButton />
          <Button variant="secondary" size="sm" disabled={!hasEndedDownloads} onClick={clearEnded}>
            Clear ended
          </Button>
        </>
      }
      contentClassName="gap-3 overflow-y-auto pr-1"
    >
      <HeldDownloadsNotice />
      {downloads.length === 0 ? (
        <EmptyNote icon={Download} title="No downloads">
          The episodes you download show here with their progress.
        </EmptyNote>
      ) : (
        <ul className="overflow-hidden rounded-lg border border-white/10">
          {downloads.map((download) => (
            <DownloadRow key={download.id} download={download} />
          ))}
        </ul>
      )}
    </ScreenPage>
  );
}

/** Writes how the downloads stand together, e.g. "2 running, 1 failed"; nothing while there are none. */
function describeSummary(summary: DownloadsSummary, downloadCount: number): string {
  if (downloadCount === 0) {
    return "";
  }
  const parts = [
    ...(summary.activeCount > 0 ? [`${summary.activeCount} running or waiting`] : []),
    ...(summary.heldCount > 0 ? [`${summary.heldCount} held`] : []),
    ...(summary.failedCount > 0 ? [`${summary.failedCount} failed`] : []),
  ];
  return parts.length === 0 ? "All done" : parts.join(", ");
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
      Open the folder
    </Button>
  );
}
