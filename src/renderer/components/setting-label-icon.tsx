import type { OptionIcon } from "@/settings/setting-options";

/** Props of `SettingLabelIcon`. */
interface SettingLabelIconProps {
  icon: OptionIcon;
}

/**
 * The small icon before a setting's name, in the quiet color of the names: for finding a setting at a
 * glance among many.
 */
export function SettingLabelIcon({ icon }: SettingLabelIconProps) {
  const Icon = icon;
  return <Icon className="size-4 shrink-0 text-muted-foreground" />;
}
