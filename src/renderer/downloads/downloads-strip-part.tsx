import { Download, TriangleAlert } from "lucide-react";
import { ProgressBar } from "@/components/progress-bar";
import { WithTooltip } from "@/components/with-tooltip";
import { formatCount } from "@/format/formats";
import { showMainWindowScreen } from "@/main-window-state/main-window-screens";
import { summarizeDownloads, useBatchDoneFraction, useDownloads } from "./downloads-status";

/**
 * The downloads' half of the strip along the window's bottom: how many downloads run and how far they
 * are together, and how many failed. A click shows the Downloads screen.
 */
export function DownloadsStripPart() {
  const { activeCount, failedCount } = summarizeDownloads(useDownloads());
  const activeFraction = useBatchDoneFraction();
  return (
    <WithTooltip text="Show the downloads" side="top">
      <button
        type="button"
        onClick={() => showMainWindowScreen("downloads")}
        className="flex min-w-0 items-center gap-3 text-xs whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
      >
        {activeCount === 0 ? (
          <span>No downloads running</span>
        ) : (
          <span className="flex animate-in items-center gap-2 text-foreground duration-standard fade-in">
            <Download className="size-3.5" />
            {formatCount(activeCount, "download")} running
            <ProgressBar fraction={activeFraction} label="All downloads" className="w-24" />
            <span className="tabular-nums">{Math.round((activeFraction ?? 0) * 100)}%</span>
          </span>
        )}
        {failedCount > 0 && (
          <span className="flex animate-in items-center gap-1.5 text-amber-300 duration-standard fade-in">
            <TriangleAlert className="size-3.5" />
            {failedCount} failed
          </span>
        )}
      </button>
    </WithTooltip>
  );
}
