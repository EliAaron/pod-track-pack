import { Check } from "lucide-react";
import type { Download } from "@shared/downloads/download";
import { Button } from "@/components/ui/button";
import { DownloadControlButtons } from "@/downloads/download-control-buttons";
import { DownloadStateNote } from "@/downloads/download-state-note";
import { showMainWindowScreen } from "@/main-window-state/main-window-screens";
import type { QueueRequestState } from "./use-queue-request";

/** Props of `QueueRequestNote`. */
interface QueueRequestNoteProps {
  state: QueueRequestState;
  /** The download the request queued, as it stands; undefined until the downloads show it. */
  download: Download | undefined;
}

/**
 * What became of a request to queue a download: how the download it queued goes (waiting, how far with
 * its time, paused, done, held, or failed), with its buttons and one to show the downloads; or why it
 * couldn't be queued. Nothing before the request, and while it is made.
 */
export function QueueRequestNote({ state, download }: QueueRequestNoteProps) {
  if (state.step === "failed") {
    return (
      <p role="alert" className="animate-in text-sm text-amber-300 duration-standard fade-in">
        {state.reason}
      </p>
    );
  }
  if (state.step !== "queued") {
    return null;
  }
  return (
    <div className="flex min-h-7 animate-in items-center gap-3 text-sm duration-standard fade-in">
      {download ? (
        <>
          <span className="w-72">
            <DownloadStateNote download={download} layout="full" />
          </span>
          <DownloadControlButtons download={download} />
        </>
      ) : (
        <span className="flex items-center gap-2 text-emerald-300">
          <Check className="size-4" />
          Added to Downloads
        </span>
      )}
      <Button variant="ghost" size="xs" onClick={() => showMainWindowScreen("downloads")}>
        Show downloads
      </Button>
    </div>
  );
}
