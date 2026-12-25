import { ClockArrowUp } from "lucide-react";
import { mp3LibrarySendingSettingsSection } from "@shared/mp3-library/mp3-library-settings";
import { SettingSwitch } from "@/components/setting-switch";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { useIsNarrowList } from "./narrow-list";

/**
 * The `Send automatically` setting as a switch in the To send list's heading: on has every file to send
 * sent automatically, off none (the same setting as on the Settings screen). In a narrow list its icon stands for its name.
 */
export function SendAutomaticallySwitch() {
  const { values, updateValues } = usePersistentSettingsSection(mp3LibrarySendingSettingsSection);
  const isNarrow = useIsNarrowList();
  return (
    <span className="text-xs whitespace-nowrap text-muted-foreground">
      <SettingSwitch
        label={
          isNarrow ? (
            <ClockArrowUp aria-label="Send automatically" className="size-3.5" />
          ) : (
            "Send automatically"
          )
        }
        isOn={values.isSentAutomatically}
        onChange={(isOn) =>
          updateValues((currentValues) => ({ ...currentValues, isSentAutomatically: isOn }))
        }
        tooltip="Send automatically: every file once it is downloaded and the MP3 library is connected"
      />
    </span>
  );
}
