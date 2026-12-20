import { DownloadsStripPart } from "@/downloads/downloads-strip-part";
import { PlayerStripPart } from "@/player/player-strip-part";

/**
 * The strip along the main window's bottom, under every screen: the downloads in progress at the left,
 * the player (plugged in or not, its free space, the files that wait) at the right.
 */
export function StatusStrip() {
  return (
    <footer className="flex h-9 shrink-0 items-center justify-between gap-6 border-t border-white/10 px-4">
      <DownloadsStripPart />
      <PlayerStripPart />
    </footer>
  );
}
