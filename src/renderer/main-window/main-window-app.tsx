import { APP_NAME } from "@shared/app-info/app-name";
import { useAppVersion } from "@/app-info/use-app-version";
import { MainWindowTitleRow } from "./main-window-title-row";

/** The main window's page: its title row and, until the screens are built, a note saying so. */
export function MainWindowApp() {
  return (
    <div className="flex h-screen flex-col">
      <MainWindowTitleRow />
      <main className="flex flex-1 items-center justify-center">
        <NothingBuiltYetNote />
      </main>
    </div>
  );
}

/** The app's name and version (fading in once the main process has answered), and what comes next. */
function NothingBuiltYetNote() {
  const appVersion = useAppVersion();
  const versionVisibility = appVersion === undefined ? "opacity-0" : "opacity-100";
  return (
    <div className="text-center">
      <h1 className="text-2xl font-semibold">{APP_NAME}</h1>
      <p
        className={`mt-2 text-sm text-muted-foreground transition-opacity duration-standard ${versionVisibility}`}
      >
        Version {appVersion ?? ""}
      </p>
      <p className="mt-6 text-sm text-muted-foreground">
        Nothing is built yet. The screens come next.
      </p>
    </div>
  );
}
