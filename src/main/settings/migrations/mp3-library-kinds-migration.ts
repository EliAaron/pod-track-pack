import { isPlainObject } from "@shared/json/plain-object";
import type { SettingsMigration } from "./settings-migration";

/**
 * Version 4: an MP3 library is of a kind, which says what is kept of its place. The ones there were are
 * folders, or have none yet.
 */
export const MP3_LIBRARY_KINDS_MIGRATION: SettingsMigration = {
  toVersion: 4,
  migrate: (sections) => {
    const { mp3Libraries } = sections;
    if (!isPlainObject(mp3Libraries) || !Array.isArray(mp3Libraries.libraries)) {
      return sections;
    }
    return {
      ...sections,
      mp3Libraries: {
        ...mp3Libraries,
        libraries: mp3Libraries.libraries.filter(isPlainObject).map(({ folder, ...library }) => ({
          ...library,
          kindId: "folder",
          locator: folder ?? {},
        })),
      },
    };
  },
};
