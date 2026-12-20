import type { ComponentType } from "react";

/** A small picture standing for a choice: an icon component, sized and colored by where it is shown. */
export type OptionIcon = ComponentType<{ className?: string }>;

/** A choice in a settings list: its stored value and the text shown to the user. */
export interface SettingOption<TValue extends string | number> {
  value: TValue;
  label: string;
  /** What the choice does, shown as a tooltip in lists that show tooltips. */
  description?: string;
  /** Its icon, shown before the label in rows of tabs and in drop-down lists. */
  icon?: OptionIcon;
}
