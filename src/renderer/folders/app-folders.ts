import { create } from "zustand";
import { downloadSettingsSection } from "@shared/downloads/download-settings";
import type { AppFolderPaths } from "@shared/folders/folders-ipc";
import { getDefaultFolders } from "@/platform/folders";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";

/** The default folders, asked for once; undefined until the main process has answered. */
const useDefaultFoldersStore = create<{ defaultFolders: AppFolderPaths | undefined }>(() => ({
  defaultFolders: undefined,
}));

getDefaultFolders()
  .then((defaultFolders) => useDefaultFoldersStore.setState({ defaultFolders }))
  .catch((error: unknown) => console.error("Could not read the default folders.", error));

/** Returns the folders the app writes to while none is chosen in Settings; undefined until known. */
export function useDefaultFolders(): AppFolderPaths | undefined {
  return useDefaultFoldersStore((state) => state.defaultFolders);
}

/**
 * Returns the folders the app writes to as things are: those chosen in Settings, otherwise the defaults;
 * undefined until the defaults are known.
 */
export function useAppFolders(): AppFolderPaths | undefined {
  const { values } = usePersistentSettingsSection(downloadSettingsSection);
  const defaultFolders = useDefaultFolders();
  return (
    defaultFolders && {
      waitingFolderPath: values.waitingFolderPath || defaultFolders.waitingFolderPath,
      videosFolderPath: values.videosFolderPath || defaultFolders.videosFolderPath,
      audioFolderPath: values.audioFolderPath || defaultFolders.audioFolderPath,
      filesFolderPath: values.filesFolderPath || defaultFolders.filesFolderPath,
    }
  );
}
