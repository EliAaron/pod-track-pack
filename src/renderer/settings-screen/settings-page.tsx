import type { ReactNode } from "react";
import { SettingsCard } from "@/components/settings-card";
import { SETTINGS_CATEGORY_OPTIONS, type SettingsCategory } from "./settings-categories";

/** Props of `SettingsPage`. */
interface SettingsPageProps {
  category: SettingsCategory;
  /** The page's groups (`SettingsGroup`). */
  children: ReactNode;
}

/**
 * A category's page: its icon and name, then its groups of settings, in two columns where the page is
 * wide enough. The groups scroll when they don't fit.
 */
export function SettingsPage({ category, children }: SettingsPageProps) {
  const option = SETTINGS_CATEGORY_OPTIONS.find((candidate) => candidate.value === category);
  // React needs a capitalized name to draw a component held in a variable
  const Icon = option?.icon;
  return (
    <section className="@container flex min-h-0 min-w-0 flex-1 flex-col gap-4">
      <header className="flex min-h-8 items-center">
        <h1 className="flex items-center gap-2 text-lg font-medium">
          {Icon && <Icon className="size-5 text-muted-foreground" />}
          {option?.label}
        </h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1 scheme-dark">
        {/* CSS columns: the groups flow down the first column, then the second, each kept whole */}
        <div className="max-w-5xl gap-6 @2xl:columns-2">{children}</div>
      </div>
    </section>
  );
}

/** Props of `SettingsGroup`. */
interface SettingsGroupProps {
  title: string;
  children: ReactNode;
}

/** A titled card of related settings on a page, kept whole within one column. */
export function SettingsGroup({ title, children }: SettingsGroupProps) {
  return (
    <SettingsCard title={title} className="mb-6 break-inside-avoid last:mb-0">
      {children}
    </SettingsCard>
  );
}
