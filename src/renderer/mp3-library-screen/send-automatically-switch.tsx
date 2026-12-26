import { ClockArrowUp } from "lucide-react";
import { SettingSwitch } from "@/components/setting-switch";
import { useSendAutomatically } from "@/mp3-library/use-send-automatically";
import { useIsNarrowList } from "@/mp3-library-lists/list-width";

/**
 * The library's `Send automatically` setting as a switch in the To send list's heading: on has every file
 * to send sent automatically, off none (the same setting as on the Settings screen). In a narrow list its
 * icon stands for its name.
 */
export function SendAutomaticallySwitch() {
  const { isOn, switchOn } = useSendAutomatically();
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
        isOn={isOn}
        onChange={switchOn}
        tooltip="Send automatically: every file once it is downloaded and the MP3 library is connected"
      />
    </span>
  );
}
