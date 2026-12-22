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
        label="Use Firefox's sign-in to YouTube when YouTube asks for one"
        isOn={values.isFirefoxSignInUsed}
        onChange={(isFirefoxSignInUsed) =>
          updateValues((current) => ({ ...current, isFirefoxSignInUsed }))
        }
      />
      <SettingNote>
        YouTube sometimes asks a computer to sign in before it gives a video. With this on, such a
        download is tried again with Firefox&apos;s sign-in: the app reads Firefox&apos;s cookies
        and sends them to YouTube alone, as Firefox does. YouTube may restrict an account it sees
        used by a downloading program, so a spare account is safer than your own. With this off,
        such downloads wait and are tried again by themselves every 30 minutes, for a day.
      </SettingNote>
    </SettingsGroup>
  );
}
