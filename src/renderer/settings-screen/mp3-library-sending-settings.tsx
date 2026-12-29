import { mp3LibrarySendingSettingsSection } from "@shared/mp3-library/mp3-library-settings";
import { SettingSwitch } from "@/components/setting-switch";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";

/** Whether the computer's copy of a file goes once it was sent. */
export function LocalCopySetting() {
  const { values, updateValues } = usePersistentSettingsSection(mp3LibrarySendingSettingsSection);
  return (
    <SettingSwitch
      label="Delete local copy after sending"
      isOn={values.isComputerCopyRemoved}
      onChange={(isOn) =>
        updateValues((currentValues) => ({ ...currentValues, isComputerCopyRemoved: isOn }))
      }
    />
  );
}
