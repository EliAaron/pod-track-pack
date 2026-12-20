import type { ReactNode } from "react";
import type { OptionIcon } from "@/settings/setting-options";

/** Props of `EmptyNote`. */
interface EmptyNoteProps {
  /** A large, dim icon above the text. */
  icon: OptionIcon;
  /** What is missing, e.g. "No channels yet". */
  title: string;
  /** What to do about it, in a line or two; may hold a button. */
  children?: ReactNode;
}

/** A calm note in the middle of a list's place while the list has nothing to show. */
export function EmptyNote({ icon, title, children }: EmptyNoteProps) {
  const Icon = icon;
  return (
    <div className="flex min-h-40 flex-1 animate-in flex-col items-center justify-center gap-3 p-6 text-center duration-standard fade-in">
      <Icon className="size-10 text-muted-foreground/40" />
      <p className="text-sm">{title}</p>
      {children && (
        <div className="flex max-w-md flex-col items-center gap-3 text-sm text-muted-foreground">
          {children}
        </div>
      )}
    </div>
  );
}
