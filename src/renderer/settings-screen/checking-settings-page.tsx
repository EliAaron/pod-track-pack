import { checkingSettingsSection } from "@shared/checking/checking-settings";
import { SettingNote } from "@/components/setting-note";
import { SettingSwitch } from "@/components/setting-switch";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { SettingsGroup, SettingsPage } from "./settings-page";

/** The Checking page: whether the sources are asked for new episodes when the app starts. */
export function CheckingSettingsPage() {
  const { values, updateValues } = usePersistentSettingsSection(checkingSettingsSection);
  return (
    <SettingsPage category="checking">
      <SettingsGroup title="New episodes">
        <SettingSwitch
          label="Check for new episodes when the app starts"
          isOn={values.isCheckedAtStart}
          onChange={(isCheckedAtStart) => updateValues(() => ({ isCheckedAtStart }))}
        />
        <SettingNote>
          Check now on the What&apos;s new screen asks the sources at any time.
        </SettingNote>
      </SettingsGroup>
    </SettingsPage>
  );
}
