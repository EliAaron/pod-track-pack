import { checkingSettingsSection } from "@shared/checking/checking-settings";
import { SettingNote } from "@/components/setting-note";
import { SettingSwitch } from "@/components/setting-switch";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { SettingsGroup } from "./settings-group";

/** The Settings screen's card for checking the sources: whether they are asked when the app starts. */
export function CheckingGroup() {
  const { values, updateValues } = usePersistentSettingsSection(checkingSettingsSection);
  return (
    <SettingsGroup title="Checking">
      <SettingSwitch
        label="Check for new episodes when the app starts"
        isOn={values.isCheckedAtStart}
        onChange={(isCheckedAtStart) => updateValues(() => ({ isCheckedAtStart }))}
      />
      <SettingNote>
        Check now on the What&apos;s new screen asks the sources at any time.
      </SettingNote>
    </SettingsGroup>
  );
}
