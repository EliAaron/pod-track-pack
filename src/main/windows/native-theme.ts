import { nativeTheme } from "electron";

/**
 * Asks for the dark look in what Windows and Chromium draw themselves (e.g. menus and file dialogs), to
 * match the app, whatever the Windows setting. The pages choose their own colors (the `dark` class), so
 * they don't change.
 */
export function applyDarkNativeTheme(): void {
  nativeTheme.themeSource = "dark";
}
