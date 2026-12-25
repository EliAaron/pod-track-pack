import { AudioLines, File, FileMusic, Video, type LucideIcon } from "lucide-react";
import type { SavedFileForm } from "@shared/saved-files/saved-files-ipc";

/** The icons of the files saved for themselves, not for the MP3 library, by what they are. */
export const OWN_FILE_ICONS: Readonly<Record<SavedFileForm, LucideIcon>> = {
  mp3File: FileMusic,
  originalAudio: AudioLines,
  video: Video,
  linkedFile: File,
};
