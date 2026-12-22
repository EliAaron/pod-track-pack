import { isPlainObject } from "@shared/json/plain-object";
import type { SettingsMigration } from "./settings-migration";

/** The sections named after the player before it was called the MP3 library, with their names now. */
const RENAMED_SECTIONS: Readonly<Record<string, string>> = {
  playerFolder: "mp3LibraryFolder",
  playerSending: "mp3LibrarySending",
  playerOrganizing: "mp3LibraryOrganizing",
  playerSentFiles: "mp3LibrarySentFiles",
};

/** The fields that name a screen or a settings page, each in its section. */
const SCREEN_FIELDS = [
  { sectionName: "mainWindowScreen", fieldName: "activeScreen" },
  { sectionName: "settingsScreen", fieldName: "shownCategory" },
] as const;

/** Version 2: the player is called the MP3 library, in the sections' names and in the screens named. */
export const MP3_LIBRARY_NAMES_MIGRATION: SettingsMigration = {
  toVersion: 2,
  migrate: (sections) => renameScreenValues(renameSections(sections)),
};

function renameSections(sections: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(sections).map(([name, values]) => [RENAMED_SECTIONS[name] ?? name, values]),
  );
}

function renameScreenValues(sections: Record<string, unknown>): Record<string, unknown> {
  const renamedSections = { ...sections };
  for (const { sectionName, fieldName } of SCREEN_FIELDS) {
    const values = renamedSections[sectionName];
    if (isPlainObject(values) && values[fieldName] === "player") {
      renamedSections[sectionName] = { ...values, [fieldName]: "mp3Library" };
    }
  }
  return renamedSections;
}
