import { isolateDirection } from "@shared/text/text-direction";
import { ConfirmButton } from "@/components/confirm-button";
import { usePlainRequest } from "@/hooks/use-plain-request";
import { AutomaticCopyingChoice } from "@/mp3-library/automatic-copying-choice";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useDestinationMp3LibraryIds, useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { useAutomaticCopying } from "@/mp3-library/use-automatic-copying";
import { removeMp3Library } from "@/platform/mp3-library";
import { Mp3LibraryChannelsSetting } from "./mp3-library-channels-setting";
import { Mp3LibraryNameSetting } from "./mp3-library-name-setting";
import { Mp3LibraryPlaceSetting } from "./mp3-library-place-setting";
import { SendAutomaticallySetting } from "./mp3-library-sending-settings";
import { SettingFailure } from "./setting-failure";
import { SettingsGroup } from "./settings-page";

/**
 * The settings of one of several MP3 libraries: its name and place, how files get to it, or from it where it
 * is read-only, and a button that removes it. The last library that files can be sent to has no such button.
 */
export function Mp3LibrarySettingsGroup() {
  const name = useMp3LibraryStatus((status) => status.name);
  const isReadOnly = useMp3LibraryStatus((status) => status.abilities.isReadOnly);
  const isOneOfSeveral = useDestinationMp3LibraryIds().length > 1;
  return (
    <SettingsGroup title={isolateDirection(name)}>
      <Mp3LibraryNameSetting />
      <Mp3LibraryPlaceSetting />
      {isReadOnly ? (
        <CopyAutomaticallySetting />
      ) : (
        <>
          {isOneOfSeveral && <Mp3LibraryChannelsSetting />}
          <SendAutomaticallySetting />
        </>
      )}
      {(isReadOnly || isOneOfSeveral) && <RemoveMp3LibraryButton />}
    </SettingsGroup>
  );
}

/** Whether the library's new files are copied to another one by themselves (the same as on its page). */
function CopyAutomaticallySetting() {
  const { automaticCopying, changeAutomaticCopying } = useAutomaticCopying();
  return (
    <AutomaticCopyingChoice automaticCopying={automaticCopying} onChange={changeAutomaticCopying} />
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
