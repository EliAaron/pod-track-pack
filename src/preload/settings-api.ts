import { ipcRenderer } from "electron";
import {
  SETTINGS_CHANNELS,
  type SettingsApi,
  type SettingsSectionChange,
} from "@shared/settings/settings-ipc";
import { subscribeToMainProcessEvents } from "./main-process-events";

/** Renderer side of the settings feature: forwards calls to the main process over IPC. */
export const settingsApi: SettingsApi = {
  loadSection: (sectionName) => ipcRenderer.invoke(SETTINGS_CHANNELS.loadSection, sectionName),
  loadAllSections: () =>
    ipcRenderer.invoke(SETTINGS_CHANNELS.loadAllSections) as Promise<Record<string, unknown>>,
  saveSection: (sectionName, values) =>
    ipcRenderer.invoke(SETTINGS_CHANNELS.saveSection, sectionName, values) as Promise<void>,
  subscribeToSectionChanges: (listener) =>
    subscribeToMainProcessEvents<SettingsSectionChange>(SETTINGS_CHANNELS.sectionChanged, listener),
};
