import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { showMainWindowScreen } from "@/main-window-state/main-window-screens";
import type { QueueRequestState } from "./use-queue-request";

/** Props of `QueueRequestNote`. */
interface QueueRequestNoteProps {
  state: QueueRequestState;
}

/**
 * What became of a request to queue a download: that it was added to the downloads (with a button to
 * show them), or why it couldn't be. Nothing before the request, and while it is made.
 */
export function QueueRequestNote({ state }: QueueRequestNoteProps) {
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
    <p className="flex animate-in items-center gap-2 text-sm text-emerald-300 duration-standard fade-in">
      <Check className="size-4" />
      Added to the downloads.
      <Button variant="ghost" size="xs" onClick={() => showMainWindowScreen("downloads")}>
        Show the downloads
      </Button>
    </p>
  );
}
