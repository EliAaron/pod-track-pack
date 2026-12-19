import { app, Menu, type Input, type WebContents } from "electron";

/**
 * Removes Electron's default application menu (File, Edit, View, Window): the app doesn't use it, and its
 * bar came up whenever Alt was pressed. Its one useful shortcut stays: Ctrl+Shift+I or F12 opens or closes
 * the developer tools of any of the app's windows. Call before the first window is created.
 */
export function removeApplicationMenu(): void {
  Menu.setApplicationMenu(null);
  app.on("web-contents-created", (_event, webContents) => addDeveloperToolsShortcut(webContents));
}

/** Opens or closes the page's developer tools on Ctrl+Shift+I or F12 (not inside the tools themselves). */
function addDeveloperToolsShortcut(webContents: WebContents): void {
  webContents.on("before-input-event", (event, input) => {
    const isDeveloperToolsPage = webContents.getURL().startsWith("devtools://");
    if (isDeveloperToolsShortcut(input) && !isDeveloperToolsPage) {
      event.preventDefault();
      webContents.toggleDevTools();
    }
  });
}

function isDeveloperToolsShortcut(input: Input): boolean {
  if (input.type !== "keyDown" || input.isAutoRepeat) {
    return false;
  }
  return input.key === "F12" || (input.control && input.shift && input.key.toLowerCase() === "i");
}
