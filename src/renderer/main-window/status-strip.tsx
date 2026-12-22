import { DownloadsStripPart } from "@/downloads/downloads-strip-part";
import { Mp3LibraryStripPart } from "@/mp3-library/mp3-library-strip-part";

/**
 * The strip along the main window's bottom, under every screen: the downloads in progress at the left,
 * the MP3 library (connected or not, its free space, the files that wait) at the right.
 */
export function StatusStrip() {
  return (
    <footer className="flex h-9 shrink-0 items-center justify-between gap-6 border-t border-white/10 px-4">
      <DownloadsStripPart />
      <Mp3LibraryStripPart />
    </footer>
  );
}
