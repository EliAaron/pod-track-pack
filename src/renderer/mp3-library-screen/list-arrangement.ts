import { Columns2, Rows2 } from "lucide-react";
import { completeObject, oneOfSetting } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import type { SettingOption } from "@/settings/setting-options";

/** How the MP3 library screen's two lists stand: one above the other, or side by side. */
type ListArrangement = "stacked" | "sideBySide";

/** The arrangements to choose from. */
export const LIST_ARRANGEMENT_OPTIONS: readonly SettingOption<ListArrangement>[] = [
  { value: "stacked", label: "Stacked", icon: Rows2 },
  { value: "sideBySide", label: "Side by side", icon: Columns2 },
];

/** The chosen arrangement, remembered between runs. */
export const LIST_ARRANGEMENT_SETTINGS = defineSettingsSection(
  "mp3LibraryListArrangement",
  completeObject({
    arrangement: oneOfSetting<ListArrangement>(
      LIST_ARRANGEMENT_OPTIONS.map(({ value }) => value),
      "stacked",
    ),
  }),
);
