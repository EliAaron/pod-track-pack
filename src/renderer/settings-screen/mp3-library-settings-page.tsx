import { FolderInput } from "lucide-react";
import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { mp3LibrarySendingSettingsSection } from "@shared/mp3-library/mp3-library-settings";
import { IconButton } from "@/components/icon-button";
import { SettingNote } from "@/components/setting-note";
import { SettingSwitch } from "@/components/setting-switch";
import { WithTooltip } from "@/components/with-tooltip";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { useChooseMp3LibraryFolder } from "@/mp3-library/use-choose-mp3-library-folder";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { Mp3LibraryOrganizingRules } from "./mp3-library-organizing-settings";
import { SettingsGroup, SettingsPage } from "./settings-page";

/**
 * The MP3 library page: the MP3 library's folder, how finished downloads are sent to it, and what the
 * MP3 library screen's Organize button does.
 */
export function Mp3LibrarySettingsPage() {
  return (
    <SettingsPage category="mp3Library">
      <SettingsGroup title="Where files are sent">
        <Mp3LibraryFolderSetting />
        <SettingNote>
          The app keeps a small file in this folder and knows the MP3 library by it, whatever drive
          letter Windows gives it. Any folder will do: on an MP3 player, a memory card, or the
          computer.
        </SettingNote>
      </SettingsGroup>
      <SettingsGroup title="Sending">
        <Mp3LibrarySendingSettings />
      </SettingsGroup>
      <SettingsGroup title="Organize">
        <Mp3LibraryOrganizingRules />
      </SettingsGroup>
    </SettingsPage>
  );
}

/**
 * The MP3 library's folder: where it is now (or that the MP3 library isn't connected), and a button to
 * choose it in a Windows dialog. When the picked folder can't be the MP3 library's, the reason shows under it.
 */
function Mp3LibraryFolderSetting() {
  const status = useMp3LibraryStatus();
  const { chooseFolder, isChoosing, failureReason } = useChooseMp3LibraryFolder();
  const folderText = status.isKnown ? describeMp3LibraryFolder(status) : "";
  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted-foreground">The MP3 library&apos;s folder</span>
      <div className="flex items-center gap-1">
        <WithTooltip text={folderText} isShownOnlyWhenCutOff>
          <span
            key={folderText}
            dir="auto"
            className="min-w-0 flex-1 animate-in truncate duration-standard fade-in"
          >
            {folderText}
          </span>
        </WithTooltip>
        <IconButton
          label="Choose the MP3 library's folder"
          isDisabled={isChoosing}
          onClick={chooseFolder}
        >
          <FolderInput />
        </IconButton>
      </div>
      {failureReason && (
        <p role="alert" className="animate-in text-xs text-destructive duration-standard fade-in">
          {failureReason}
        </p>
      )}
    </div>
  );
}

/** Writes where the MP3 library's folder is, or why that can't be said. */
function describeMp3LibraryFolder(status: Mp3LibraryStatus): string {
  if (status.chosenPathBelowDrive === null) {
    return "Not chosen yet";
  }
  if (status.folderPath !== null) {
    return status.folderPath;
  }
  return status.chosenPathBelowDrive === ""
    ? "Not connected"
    : `Not connected (${status.chosenPathBelowDrive})`;
}

/** The two switches of sending: by itself, and whether the computer's copy goes once a file is sent. */
function Mp3LibrarySendingSettings() {
  const { values, updateValues } = usePersistentSettingsSection(mp3LibrarySendingSettingsSection);
  return (
    <>
      <SettingSwitch
        label="Send finished downloads by themselves"
        isOn={values.isSentAutomatically}
        onChange={(isOn) =>
          updateValues((currentValues) => ({ ...currentValues, isSentAutomatically: isOn }))
        }
      />
      <SettingNote>
        While the MP3 library is connected, and when it is connected while files wait. Otherwise
        they wait for the Send to MP3 library button.
      </SettingNote>
      <SettingSwitch
        label="Remove the computer's copy once it is in the MP3 library"
        isOn={values.isComputerCopyRemoved}
        onChange={(isOn) =>
          updateValues((currentValues) => ({ ...currentValues, isComputerCopyRemoved: isOn }))
        }
      />
      <SettingNote>Only after the copy in the MP3 library was checked.</SettingNote>
    </>
  );
}
