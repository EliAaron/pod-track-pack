import { ScreenPage } from "@/components/screen-page";
import { AboutGroup } from "./about-group";
import { BackupGroup } from "./backup-group";
import { CheckingGroup } from "./checking-group";
import { DownloadsGroup } from "./downloads-group";
import { HelperProgramsGroup } from "./helper-programs-group";
import { PlayerGroup } from "./player-group";

/**
 * The Settings screen: a page of cards, each a group of related settings, in two columns where the
 * window is wide enough.
 */
export function SettingsScreen() {
  return (
    <ScreenPage title="Settings" contentClassName="@container overflow-y-auto pr-1">
      {/* CSS columns: the groups flow down the first column, then the second, each kept whole */}
      <div className="max-w-5xl gap-6 @2xl:columns-2">
        <DownloadsGroup />
        <PlayerGroup />
        <CheckingGroup />
        <HelperProgramsGroup />
        <BackupGroup />
        <AboutGroup />
      </div>
    </ScreenPage>
  );
}
