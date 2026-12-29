import { SettingSwitch } from "@/components/setting-switch";
import { useSendAutomatically } from "@/mp3-library/use-send-automatically";

/**
 * The library's `Send automatically` setting as a switch: on has every file to send sent automatically, off
 * none; single files can be switched afterwards.
 */
export function SendAutomaticallySwitch() {
  const { isOn, switchOn } = useSendAutomatically();
  return (
    <SettingSwitch
      label="Send automatically"
      isOn={isOn}
      onChange={switchOn}
      tooltip="Every file, once it is downloaded and the MP3 library is connected"
    />
  );
}
