import { mp3LibrarySendingSettingsSection } from "@shared/mp3-library/mp3-library-settings";
import { SettingSwitch } from "@/components/setting-switch";
import { useSendAutomatically } from "@/mp3-library/use-send-automatically";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";

/** Whether files are sent to the MP3 library by themselves (the same switch as in its To send list). */
export function SendAutomaticallySetting() {
  const { isOn, switchOn } = useSendAutomatically();
  return <SettingSwitch label="Send automatically" isOn={isOn} onChange={switchOn} />;
}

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
