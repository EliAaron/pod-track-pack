import { Headphones } from "lucide-react";
import { SettingNote } from "@/components/setting-note";
import { Button } from "@/components/ui/button";
import { showMainWindowScreen } from "@/main-window-state/main-window-screens";
import { GoogleAccountGroup } from "./google-account-group";
import { Mp3LibraryOrganizingRules } from "./mp3-library-organizing-settings";
import { LocalCopySetting } from "./mp3-library-sending-settings";
import { SettingsGroup, SettingsPage } from "./settings-page";

/**
 * The MP3 library page: what is the same for every MP3 library. Where the libraries themselves are added
 * and set up, when the computer's copy of a sent file goes, the Google account for libraries in Google
 * Drive, and what the MP3 library screen's Organize button does.
 */
export function Mp3LibrarySettingsPage() {
  return (
    <SettingsPage category="mp3Library">
      <SettingsGroup title="Libraries">
        <div className="flex items-center justify-between gap-3">
          <SettingNote>Added and set up on the MP3 library screen.</SettingNote>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={() => showMainWindowScreen("mp3Library")}
          >
            <Headphones />
            Open
          </Button>
        </div>
      </SettingsGroup>
      <SettingsGroup title="Sending">
        <LocalCopySetting />
        <SettingNote>Once every library it goes to has a verified copy.</SettingNote>
      </SettingsGroup>
      <GoogleAccountGroup />
      <SettingsGroup title="Organize">
        <Mp3LibraryOrganizingRules />
      </SettingsGroup>
    </SettingsPage>
  );
}
