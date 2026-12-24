import { useState } from "react";
import { appUpdateSettingsSection } from "@shared/app-updates/app-update-settings";
import type { AppUpdateStatus } from "@shared/app-updates/app-updates-ipc";
import { useAppUpdateStatus, useIsInstalledForAllUsers } from "@/app-updates/app-update-status";
import { ALL_USERS_INSTALL_NOTE, describeUpdateStatus } from "@/app-updates/app-update-texts";
import { ReleaseNotes } from "@/app-updates/release-notes";
import { SettingNote } from "@/components/setting-note";
import { SettingSwitch } from "@/components/setting-switch";
import { Button } from "@/components/ui/button";
import { checkForAppUpdate, downloadAppUpdate, restartToUpdate } from "@/platform/app-updates";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { SettingsGroup } from "./settings-page";

/**
 * The app's updates: where they are at, the button that fits (Check for updates, Download and install, or
 * Restart now) with What's new for a newer version, and whether updates install by themselves. Whatever
 * the setting, an update can always be looked for and installed from here.
 */
export function AppUpdateGroup() {
  const status = useAppUpdateStatus();
  const isInstalledForAllUsers = useIsInstalledForAllUsers();
  const { values, updateValues } = usePersistentSettingsSection(appUpdateSettingsSection);
  const [areNotesShown, setAreNotesShown] = useState(false);
  const hasNewerVersion = "version" in status;

  return (
    <SettingsGroup title="Updates">
      {/* A new key per state makes the words fade in as the state changes, not at every percent */}
      <p key={status.state} className="animate-in duration-standard fade-in">
        {describeUpdateStatus(status)}
      </p>
      {hasNewerVersion && isInstalledForAllUsers && status.state !== "downloading" && (
        <SettingNote>{ALL_USERS_INSTALL_NOTE}</SettingNote>
      )}
      <div className="flex flex-wrap gap-2 empty:hidden">
        <UpdateActionButton status={status} />
        {hasNewerVersion && (
          <Button variant="ghost" size="sm" onClick={() => setAreNotesShown(!areNotesShown)}>
            {areNotesShown ? "Hide what's new" : "What's new"}
          </Button>
        )}
      </div>
      {hasNewerVersion && areNotesShown && <ReleaseNotes text={status.releaseNotes} />}
      <SettingSwitch
        label="Install updates automatically"
        isOn={values.isInstalledAutomatically}
        onChange={(isInstalledAutomatically) => updateValues(() => ({ isInstalledAutomatically }))}
      />
      <SettingNote>
        {values.isInstalledAutomatically
          ? "Downloaded in the background, installed on quit."
          : "Only on Check for updates."}
      </SettingNote>
    </SettingsGroup>
  );
}

/** The one button the status calls for: Check for updates, Download and install, or Restart now. */
function UpdateActionButton({ status }: { status: AppUpdateStatus }) {
  switch (status.state) {
    case "unavailable":
    case "downloading":
      return null;
    case "available":
      return (
        <Button size="sm" onClick={downloadAppUpdate}>
          Download and install
        </Button>
      );
    case "ready":
      return (
        <Button size="sm" onClick={restartToUpdate}>
          Restart now
        </Button>
      );
    default:
      return (
        <Button
          variant="outline"
          size="sm"
          disabled={status.state === "checking"}
          onClick={checkForAppUpdate}
        >
          Check for updates
        </Button>
      );
  }
}
