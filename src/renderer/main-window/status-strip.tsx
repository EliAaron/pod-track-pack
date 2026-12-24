import { DownloadsStripPart } from "@/downloads/downloads-strip-part";
import { Mp3LibraryStripPart } from "@/mp3-library/mp3-library-strip-part";

/**
 * The strip along the main window's bottom, under every screen: the downloads in progress at the left,
 * the MP3 library (connected or not, its free space, the files that wait) at the right, which takes the
 * room the downloads leave. A narrower window leaves out the less needed parts, the bars first.
 */
export function StatusStrip() {
  return (
    <footer className="@container shrink-0 border-t border-white/10 px-4">
      <div className="flex h-9 items-center gap-6 overflow-hidden">
        <DownloadsStripPart />
        <Mp3LibraryStripPart />
      </div>
    </footer>
  );
}
