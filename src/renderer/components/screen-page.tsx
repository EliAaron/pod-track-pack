import type { ReactNode } from "react";
import { cn } from "cn";

/** Props of `ScreenPage`. */
interface ScreenPageProps {
  /** The page's name, e.g. "What's new". */
  title: ReactNode;
  /** Tabs after the name, for a page of several parts of which one shows at a time. */
  tabs?: ReactNode;
  /** A short line after the name, dimmer, e.g. when the list was last checked. */
  subtitle?: ReactNode;
  /** Buttons at the right of the page's name, for the whole page (e.g. "Check now"). */
  actions?: ReactNode;
  /** Extra classes for the content's area, e.g. to let it scroll. */
  contentClassName?: string;
  children: ReactNode;
}

/**
 * A screen's page: its name with its buttons in a row, and its content filling the rest of the screen.
 * The content doesn't scroll by itself: a list inside it scrolls, or `contentClassName` says so.
 */
export function ScreenPage({
  title,
  tabs,
  subtitle,
  actions,
  contentClassName,
  children,
}: ScreenPageProps) {
  return (
    <section className="flex h-full min-h-0 flex-col gap-4 p-6">
      <header className="flex min-h-8 shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-lg font-medium">{title}</h1>
        {tabs}
        {subtitle && <span className="text-sm text-muted-foreground">{subtitle}</span>}
        {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className={cn("flex min-h-0 flex-1 flex-col", contentClassName)}>{children}</div>
    </section>
  );
}
