import type { ReactNode } from "react";
import { SettingsCard } from "@/components/settings-card";

/** Props of `SettingsGroup`. */
interface SettingsGroupProps {
  title: string;
  children: ReactNode;
}

/** A titled card of related settings on the Settings screen, kept whole within one column. */
export function SettingsGroup({ title, children }: SettingsGroupProps) {
  return (
    <SettingsCard title={title} className="mb-6 break-inside-avoid last:mb-0">
      {children}
    </SettingsCard>
  );
}
