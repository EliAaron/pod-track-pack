import { Cloud, Headphones, Users } from "lucide-react";
import type { Mp3LibraryKindId } from "@shared/mp3-library/mp3-library-kinds";
import type { OptionIcon } from "@/settings/setting-options";

/** How the pages show a kind of MP3 library. */
interface Mp3LibraryKindLook {
  /** Its name, where a kind is chosen. */
  label: string;
  icon: OptionIcon;
}

/** How the pages show each kind of MP3 library. */
export const MP3_LIBRARY_KIND_LOOKS: Readonly<Record<Mp3LibraryKindId, Mp3LibraryKindLook>> = {
  folder: { label: "Folder", icon: Headphones },
  myGoogleDrive: { label: "My Google Drive", icon: Cloud },
  // The sign that Google Drive itself has for what others share
  sharedWithMe: { label: "Shared with me", icon: Users },
};
