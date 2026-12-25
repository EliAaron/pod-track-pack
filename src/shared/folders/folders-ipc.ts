/** IPC channel names of the folders feature. */
export const FOLDERS_CHANNELS = {
  getDefaultFolders: "folders:get-default-folders",
  chooseFolder: "folders:choose-folder",
  openFolder: "folders:open-folder",
  showFile: "folders:show-file",
} as const;

/** The folders the app writes the user's files to. */
export interface AppFolderPaths {
  /** Where finished MP3 files wait for the MP3 library. */
  waitingFolderPath: string;
  /** Where video files are saved. */
  videosFolderPath: string;
  /** Where audio files of their own are saved (they are not sent to the MP3 library). */
  audioFolderPath: string;
  /** Where the files of other links are saved. */
  filesFolderPath: string;
}

/** API of the folders feature, exposed to the renderer by the preload script. */
export interface FoldersApi {
  /** Returns the folders the app writes to while none is chosen in Settings. */
  getDefaultFolders(): Promise<AppFolderPaths>;

  /**
   * Lets the user choose a folder in a Windows dialog, starting at the given one. Returns the chosen
   * folder's path, or null when the dialog was closed without choosing.
   */
  chooseFolder(startFolderPath: string): Promise<string | null>;

  /** Shows a folder in Windows Explorer (creating it first when it doesn't exist yet). */
  openFolder(folderPath: string): Promise<void>;

  /** Shows a file in Windows Explorer, selected in its folder. */
  showFile(filePath: string): Promise<void>;
}
