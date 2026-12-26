import { TriangleAlert } from "lucide-react";

/** A warning sign: the files to send don't all fit in the MP3 library. */
export function MissingRoomSign() {
  return (
    <TriangleAlert
      aria-label="Not enough free space"
      className="size-3.5 shrink-0 animate-in text-amber-300 duration-standard fade-in"
    />
  );
}
