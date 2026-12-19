import { app } from "electron";
import { join } from "node:path";

/** Folder inside the project where development builds keep their app data. */
const DEVELOPMENT_DATA_FOLDER_NAME = ".dev-data";

/**
 * In development, keeps app data in `.dev-data/` inside the project folder instead of the shared
 * user profile folder, so development never touches the installed app's data. Must be called before
 * the app is ready.
 */
export function isolateDevelopmentData(): void {
  if (app.isPackaged) {
    return;
  }
  app.setPath("userData", join(app.getAppPath(), DEVELOPMENT_DATA_FOLDER_NAME));
}
