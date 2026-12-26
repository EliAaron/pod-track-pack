import { cn } from "cn";

/** Props of `ConnectionLight`. */
interface ConnectionLightProps {
  isConnected: boolean;
}

/** A small round light, lit while an MP3 library is connected. */
export function ConnectionLight({ isConnected }: ConnectionLightProps) {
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
