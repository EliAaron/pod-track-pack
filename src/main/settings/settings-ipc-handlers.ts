import { BrowserWindow, ipcMain, type WebContents } from "electron";
import { SETTINGS_CHANNELS, type SettingsSectionChange } from "@shared/settings/settings-ipc";
import { requireNonEmptyString } from "../ipc/ipc-argument-validation";
import type { SettingsStore } from "./settings-store";

/** Answers the renderer's settings requests from the given store, and tells other windows about saved changes. */
export function registerSettingsIpcHandlers(settingsStore: SettingsStore): void {
  ipcMain.handle(SETTINGS_CHANNELS.loadSection, (_event, sectionName: unknown) =>
    settingsStore.loadStoredValues(requireNonEmptyString(sectionName, "sectionName")),
  );

  ipcMain.handle(SETTINGS_CHANNELS.loadAllSections, () => settingsStore.loadAllStoredValues());

  ipcMain.handle(SETTINGS_CHANNELS.saveSection, (event, sectionName: unknown, values: unknown) => {
    const validSectionName = requireNonEmptyString(sectionName, "sectionName");
    settingsStore.saveStoredValues(validSectionName, values);
    announceToOtherWindows(event.sender, { sectionName: validSectionName, values });
  });
}

/** Sends a settings change to every window except the one that made it. */
function announceToOtherWindows(
  senderWebContents: WebContents,
  change: SettingsSectionChange,
): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.webContents !== senderWebContents && !window.isDestroyed()) {
      window.webContents.send(SETTINGS_CHANNELS.sectionChanged, change);
    }
  }
}
