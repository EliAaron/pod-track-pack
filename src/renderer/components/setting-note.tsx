import type { ReactNode } from "react";

/** A setting's short explanation, just under it: one or two plain lines. */
export function SettingNote({ children }: { children: ReactNode }) {
  return <p className="-mt-1.5 text-xs text-muted-foreground">{children}</p>;
}
