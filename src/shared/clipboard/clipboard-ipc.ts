/** IPC channel names for the clipboard feature. */
export const CLIPBOARD_CHANNELS = {
  writeText: "clipboard:write-text",
} as const;

/** The Windows clipboard, available to the renderer for copying. */
export interface ClipboardApi {
  /** Puts text on the clipboard, in place of what was there. */
  writeText(text: string): Promise<void>;
}
