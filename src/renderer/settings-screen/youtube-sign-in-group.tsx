import { youtubeSignInSettingsSection } from "@shared/sources/youtube-sign-in-settings";
import { SettingNote } from "@/components/setting-note";
import { SettingSwitch } from "@/components/setting-switch";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { SettingsGroup } from "./settings-page";

/**
 * Whether a YouTube download that YouTube refuses without a sign-in is tried again with the sign-in to
 * YouTube that Firefox has, with what that means for the account.
 */
export function YoutubeSignInGroup() {
  const { values, updateValues } = usePersistentSettingsSection(youtubeSignInSettingsSection);
  return (
    <SettingsGroup title="YouTube sign-in">
      <SettingSwitch
        label="Use Firefox sign-in when required"
        isOn={values.isFirefoxSignInUsed}
        onChange={(isFirefoxSignInUsed) =>
          updateValues((current) => ({ ...current, isFirefoxSignInUsed }))
        }
      />
      <SettingNote>
        YouTube sometimes requires sign-in. When on, such downloads retry with your Firefox sign-in:
        the app reads Firefox&apos;s cookies and sends them only to YouTube. YouTube may restrict
        accounts used by download programs, so a spare account is safer. When off, such downloads
        retry every 30 minutes for a day.
      </SettingNote>
    </SettingsGroup>
  );
}
