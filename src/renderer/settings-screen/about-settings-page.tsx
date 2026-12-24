import { cn } from "cn";
import { APP_NAME } from "@shared/app-info/app-name";
import { useAppVersion } from "@/app-info/use-app-version";
import { AppUpdateGroup } from "./app-update-group";
import { SettingsGroup, SettingsPage } from "./settings-page";

/**
 * The About page: the app's name and version (fading in once it is known), what it does, and its
 * updates.
 */
export function AboutSettingsPage() {
  const appVersion = useAppVersion();
  return (
    <SettingsPage category="about">
      <SettingsGroup title="This app">
        <div className="flex items-baseline gap-2">
          <span className="text-base font-medium">{APP_NAME}</span>
          <span
            className={cn(
              "text-muted-foreground transition-opacity duration-standard",
              appVersion === undefined ? "opacity-0" : "opacity-100",
            )}
          >
            Version {appVersion ?? ""}
          </span>
        </div>
        <p className="text-muted-foreground">Collects new podcast episodes as tagged MP3 files.</p>
      </SettingsGroup>
      <AppUpdateGroup />
    </SettingsPage>
  );
}
