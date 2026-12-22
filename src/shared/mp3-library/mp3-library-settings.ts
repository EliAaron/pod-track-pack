import { z } from "zod";
import { completeObject, oneOfSetting } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";

/**
 * How finished downloads are sent to the MP3 library. The pages change these; the main process reads them
 * whenever it sends.
 */
export const mp3LibrarySendingSettingsSection = defineSettingsSection(
  "mp3LibrarySending",
  completeObject({
    /** With the MP3 library connected, finished downloads are sent without being asked. */
    isSentAutomatically: z.boolean().catch(false),
    /** A file's copy on the computer is removed once its copy in the MP3 library was checked. */
    isComputerCopyRemoved: z.boolean().catch(true),
  }),
);

/**
 * What Organize does with a file whose album tag names another folder than the one it lies in: moves it
 * into its album's folder, tags it with its folder's name, or leaves it.
 */
export const FOLDER_AND_ALBUM_RULES = ["moveToAlbumFolder", "tagWithFolderName", "leave"] as const;

/** One of the ways Organize brings a file's folder and album tag together. */
export type FolderAndAlbumRule = (typeof FOLDER_AND_ALBUM_RULES)[number];

/**
 * What Organize does with a file whose title tag differs from its file name: gives the title the file's
 * name, renames the file to its title, or leaves it.
 */
export const TITLE_AND_FILE_NAME_RULES = [
  "titleFromFileName",
  "fileNameFromTitle",
  "leave",
] as const;

/** One of the ways Organize brings a file's title tag and file name together. */
export type TitleAndFileNameRule = (typeof TITLE_AND_FILE_NAME_RULES)[number];

/**
 * How the MP3 library screen's Organize button makes the MP3 library's folders and file names match the files'
 * tags. The pages change these; the main process reads them whenever it lists or organizes the MP3 library.
 */
export const mp3LibraryOrganizingSettingsSection = defineSettingsSection(
  "mp3LibraryOrganizing",
  completeObject({
    folderAndAlbumRule: oneOfSetting(FOLDER_AND_ALBUM_RULES, "moveToAlbumFolder"),
    /** A file without an album tag, in a folder, is tagged with the folder's name. */
    isUntaggedFileTaggedWithFolderName: z.boolean().catch(true),
    titleAndFileNameRule: oneOfSetting(TITLE_AND_FILE_NAME_RULES, "titleFromFileName"),
    /** A file without a title tag gets its file name (without the extension) as its title. */
    isUntitledFileGivenFileName: z.boolean().catch(false),
  }),
);

/** The organizing settings' values. */
export type Mp3LibraryOrganizingSettings = typeof mp3LibraryOrganizingSettingsSection.defaults;
