import { FolderInput } from "lucide-react";
import type { PlayerStatus } from "@shared/player/player";
import { playerSendingSettingsSection } from "@shared/player/player-settings";
import { IconButton } from "@/components/icon-button";
import { SettingNote } from "@/components/setting-note";
import { SettingSwitch } from "@/components/setting-switch";
import { WithTooltip } from "@/components/with-tooltip";
import { usePlayerStatus } from "@/player/player-status";
import { useChoosePlayerFolder } from "@/player/use-choose-player-folder";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { PlayerOrganizingRules } from "./player-organizing-settings";
import { SettingsGroup, SettingsPage } from "./settings-page";

/**
 * The Player page: the player's folder, how finished downloads are sent to it, and what the Player
 * screen's Organize button does.
 */
export function PlayerSettingsPage() {
  return (
    <SettingsPage category="player">
      <SettingsGroup title="Where files are sent">
        <PlayerFolderSetting />
        <SettingNote>
          The app keeps a small file in this folder and knows the player by it, whatever drive
          letter Windows gives it. Any folder will do: a player, a memory card, or a folder on the
          computer.
        </SettingNote>
      </SettingsGroup>
      <SettingsGroup title="Sending">
        <PlayerSendingSettings />
      </SettingsGroup>
      <SettingsGroup title="Organize">
        <PlayerOrganizingRules />
      </SettingsGroup>
    </SettingsPage>
  );
}

/**
 * The player's folder: where it is now (or that the player isn't plugged in), and a button to choose it
 * in a Windows dialog. When the picked folder can't be the player's, the reason shows under it.
 */
function PlayerFolderSetting() {
  const status = usePlayerStatus();
  const { chooseFolder, isChoosing, failureReason } = useChoosePlayerFolder();
  const folderText = status.isKnown ? describePlayerFolder(status) : "";
  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted-foreground">The player&apos;s folder</span>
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
          label="Choose the player's folder"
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

/** Writes where the player's folder is, or why that can't be said. */
function describePlayerFolder(status: PlayerStatus): string {
  if (status.chosenPathBelowDrive === null) {
    return "Not chosen yet";
  }
  if (status.folderPath !== null) {
    return status.folderPath;
  }
  return status.chosenPathBelowDrive === ""
    ? "Not plugged in"
    : `Not plugged in (${status.chosenPathBelowDrive})`;
}

/** The two switches of sending: by itself, and whether the computer's copy goes once a file is sent. */
function PlayerSendingSettings() {
  const { values, updateValues } = usePersistentSettingsSection(playerSendingSettingsSection);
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
        While the player is plugged in, and when it is plugged in while files wait. Otherwise they
        wait for the Send to player button.
      </SettingNote>
      <SettingSwitch
        label="Remove the computer's copy once it is on the player"
        isOn={values.isComputerCopyRemoved}
        onChange={(isOn) =>
          updateValues((currentValues) => ({ ...currentValues, isComputerCopyRemoved: isOn }))
        }
      />
      <SettingNote>Only after the copy on the player was checked.</SettingNote>
    </>
  );
}
