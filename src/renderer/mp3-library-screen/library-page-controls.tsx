import { useState } from "react";
import { Settings } from "lucide-react";
import { IconButton } from "@/components/icon-button";
import { AutomaticCopyingChoice } from "@/mp3-library/automatic-copying-choice";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { useAutomaticCopying } from "@/mp3-library/use-automatic-copying";
import { Mp3LibrarySettingsDialog } from "@/mp3-library-setup/mp3-library-settings-dialog";
import { SendAutomaticallySwitch } from "./send-automatically-switch";

/**
 * What an MP3 library's page has at the right of its top line, in sight whatever its lists show: the switch
 * that has files sent to it by themselves (copied from it, where it is read-only), and the button that opens
 * its settings.
 */
export function LibraryPageControls() {
  const isReadOnly = useMp3LibraryStatus((status) => status.abilities.isReadOnly);
  const [isSettingUp, setIsSettingUp] = useState(false);
  return (
    <span className="ml-auto flex shrink-0 items-center gap-3 whitespace-nowrap">
      {isReadOnly ? <CopyAutomatically /> : <SendAutomaticallySwitch />}
      <IconButton label="Library settings" onClick={() => setIsSettingUp(true)}>
        <Settings />
      </IconButton>
      <Mp3LibrarySettingsDialog isOpen={isSettingUp} onClose={() => setIsSettingUp(false)} />
    </span>
  );
}

/** The library's `Copy automatically`: whether its new files are copied to another one, and to which. */
function CopyAutomatically() {
  const { automaticCopying, changeAutomaticCopying } = useAutomaticCopying();
  return (
    <AutomaticCopyingChoice automaticCopying={automaticCopying} onChange={changeAutomaticCopying} />
  );
}
