import { useState } from "react";
import { Plus } from "lucide-react";
import { UNKNOWN_MP3_LIBRARY_STATUS } from "@shared/mp3-library/mp3-library";
import { isolateDirection } from "@shared/text/text-direction";
import { SettingNote } from "@/components/setting-note";
import { Button } from "@/components/ui/button";
import { useGoogleAccountStatus } from "@/google-account/google-account-status";
import { Mp3LibraryIdContext } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryIds, useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { AddMp3LibraryDialog } from "./add-mp3-library-dialog";
import { GoogleAccountGroup } from "./google-account-group";
import { Mp3LibraryOrganizingRules } from "./mp3-library-organizing-settings";
import { Mp3LibraryPlaceSetting } from "./mp3-library-place-setting";
import { LocalCopySetting, SendAutomaticallySetting } from "./mp3-library-sending-settings";
import { Mp3LibrarySettingsGroup } from "./mp3-library-settings-group";
import { SettingsGroup, SettingsPage } from "./settings-page";

/**
 * The MP3 library page: where the MP3 library is, how finished downloads are sent to it, the Google account
 * for libraries in Google Drive, and what the MP3 library screen's Organize button does. More libraries can
 * be added; each then has its own settings, and what is the same for all of them follows.
 */
export function Mp3LibrarySettingsPage() {
  const [isAddingLibrary, setIsAddingLibrary] = useState(false);
  const libraryIds = useMp3LibraryIds();
  const addLibrary = () => setIsAddingLibrary(true);
  return (
    <SettingsPage category="mp3Library">
      {libraryIds.length > 1 ? (
        <SeveralLibrariesGroups libraryIds={libraryIds} onAddLibrary={addLibrary} />
      ) : (
        <Mp3LibraryIdContext value={libraryIds[0] ?? UNKNOWN_MP3_LIBRARY_STATUS.id}>
          <OnlyLibraryGroups onAddLibrary={addLibrary} />
        </Mp3LibraryIdContext>
      )}
      <GoogleAccountGroup />
      <SettingsGroup title="Organize">
        <Mp3LibraryOrganizingRules />
      </SettingsGroup>
      <AddMp3LibraryDialog isOpen={isAddingLibrary} onClose={() => setIsAddingLibrary(false)} />
    </SettingsPage>
  );
}

/** Props of `OnlyLibraryGroups`. */
interface OnlyLibraryGroupsProps {
  onAddLibrary: () => void;
}

/** The settings of the only MP3 library: where it is, and how files are sent to it. */
function OnlyLibraryGroups({ onAddLibrary }: OnlyLibraryGroupsProps) {
  const name = useMp3LibraryStatus((status) => status.name);
  const hasPlace = useMp3LibraryStatus((status) => status.presence !== "notChosen");
  const canChooseFolder = useMp3LibraryStatus((status) => status.abilities.canChooseFolder);
  // Where the only kind of library is a folder, the first one is chosen before there is a second
  const { isOffered: isGoogleDriveOffered } = useGoogleAccountStatus();
  return (
    <>
      <SettingsGroup title={canChooseFolder ? "Location" : isolateDirection(name)}>
        <Mp3LibraryPlaceSetting />
        {canChooseFolder && (
          <SettingNote>
            Any folder: on an MP3 player, a memory card, or this PC. A small marker file in it lets
            the app find it under any drive letter.
          </SettingNote>
        )}
        {(hasPlace || isGoogleDriveOffered) && <AddLibraryButton onClick={onAddLibrary} />}
      </SettingsGroup>
      <SettingsGroup title="Sending">
        <SendAutomaticallySetting />
        <SettingNote>
          Every file is sent once it is downloaded and the MP3 library is connected.
        </SettingNote>
        <LocalCopySetting />
        <SettingNote>Only after the sent copy is verified.</SettingNote>
      </SettingsGroup>
    </>
  );
}

/** Props of `SeveralLibrariesGroups`. */
interface SeveralLibrariesGroupsProps extends OnlyLibraryGroupsProps {
  libraryIds: readonly string[];
}

/** The settings of several MP3 libraries: those of each, and how files are sent to all of them. */
function SeveralLibrariesGroups({ libraryIds, onAddLibrary }: SeveralLibrariesGroupsProps) {
  return (
    <>
      {libraryIds.map((libraryId, index) => (
        // The button stays under the last library, in its column
        <div key={libraryId} className="mb-6 break-inside-avoid">
          <Mp3LibraryIdContext value={libraryId}>
            <Mp3LibrarySettingsGroup />
          </Mp3LibraryIdContext>
          {index === libraryIds.length - 1 && <AddLibraryButton onClick={onAddLibrary} />}
        </div>
      ))}
      <SettingsGroup title="Sending">
        <LocalCopySetting />
        <SettingNote>Once every library it goes to has a verified copy.</SettingNote>
      </SettingsGroup>
    </>
  );
}

function AddLibraryButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="outline" size="sm" className="self-start" onClick={onClick}>
      <Plus />
      Add library
    </Button>
  );
}
