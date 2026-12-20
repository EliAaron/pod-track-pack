import type { ReactNode } from "react";
import { cn } from "cn";

/** Props of `SettingsCard`. */
interface SettingsCardProps {
  title: string;
  /**
   * Shown after the title on the same line, smaller and dimmer, e.g. what is chosen inside; fades in
   * when it changes.
   */
  subtitle?: string;
  /** Extra classes for the card, e.g. its place among others. */
  className?: string;
  children: ReactNode;
}

/** A translucent card with a small title (and optional subtitle), grouping related settings. */
export function SettingsCard({ title, subtitle, className, children }: SettingsCardProps) {
  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-white/10 bg-white/5 p-4 text-sm",
        className,
      )}
    >
      <h2 className="text-xs tracking-wider text-muted-foreground uppercase">
        {title}
        {subtitle && (
          <span
            key={subtitle}
            className="animate-in text-[10px] text-muted-foreground/60 duration-standard fade-in"
          >
            {" · "}
            {subtitle}
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}
