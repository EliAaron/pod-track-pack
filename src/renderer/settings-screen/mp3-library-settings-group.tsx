import { isolateDirection } from "@shared/text/text-direction";
import { ConfirmButton } from "@/components/confirm-button";
import { usePlainRequest } from "@/hooks/use-plain-request";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { removeMp3Library } from "@/platform/mp3-library";
import { Mp3LibraryChannelsSetting } from "./mp3-library-channels-setting";
import { Mp3LibraryNameSetting } from "./mp3-library-name-setting";
import { Mp3LibraryPlaceSetting } from "./mp3-library-place-setting";
import { SendAutomaticallySetting } from "./mp3-library-sending-settings";
import { SettingFailure } from "./setting-failure";
import { SettingsGroup } from "./settings-page";

/**
 * The settings of one of several MP3 libraries: its name and place, the channels whose files go to it, and
 * whether they are sent by themselves; and a button that removes it.
 */
export function Mp3LibrarySettingsGroup() {
  const name = useMp3LibraryStatus((status) => status.name);
  return (
    <SettingsGroup title={isolateDirection(name)}>
      <Mp3LibraryNameSetting />
      <Mp3LibraryPlaceSetting />
      <Mp3LibraryChannelsSetting />
      <SendAutomaticallySetting />
      <RemoveMp3LibraryButton />
    </SettingsGroup>
  );
}

/** Makes the app forget the MP3 library, after a second click; its files stay where they are. */
function RemoveMp3LibraryButton() {
  const libraryId = useMp3LibraryId();
  const isShared = useMp3LibraryStatus((status) => status.sharedLink !== null);
  const { follow, failureReason } = usePlainRequest("The library couldn't be removed.");
  return (
    <div className="flex items-center justify-between gap-3">
      <SettingFailure reason={failureReason} />
      <ConfirmButton
        label={`Remove library. Its files are kept${isShared ? " and stay shared" : ""}.`}
        confirmationText="Click again to confirm"
        onConfirm={() => follow(removeMp3Library(libraryId))}
        className="ml-auto shrink-0 px-2.5"
      >
        Remove library
      </ConfirmButton>
    </div>
  );
}
