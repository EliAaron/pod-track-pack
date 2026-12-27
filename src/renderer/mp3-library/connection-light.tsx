import { cn } from "cn";
import { useMp3LibraryStatus } from "./mp3-library-status";
import { MP3_LIBRARY_KIND_LOOKS } from "./mp3-library-kind-looks";

/**
 * A small sign that is lit while the MP3 library is connected: a round light for one in a folder, and its
 * kind's icon for any other, which tells them apart.
 */
export function ConnectionLight() {
  const isConnected = useMp3LibraryStatus((status) => status.presence === "connected");
  const kindId = useMp3LibraryStatus((status) => status.kindId);
  if (kindId === "folder") {
    return (
      <span
        aria-hidden
        className={cn(
          "size-2 shrink-0 rounded-full transition-colors duration-standard",
          isConnected ? "bg-emerald-400" : "bg-white/20",
        )}
      />
    );
  }
  const Icon = MP3_LIBRARY_KIND_LOOKS[kindId].icon;
  return (
    <Icon
      className={cn(
        "size-3.5 shrink-0 transition-colors duration-standard",
        isConnected ? "text-emerald-400" : "text-white/30",
      )}
    />
  );
}
