import type { Outcome } from "@shared/ipc/outcome";
import type { Unsubscribe } from "@shared/ipc/subscription";
import type {
  AutomaticCopying,
  Mp3LibrariesStatus,
  Mp3LibraryListing,
} from "@shared/mp3-library/mp3-library";
import type { FoundLibraryPlace, NewMp3Library } from "@shared/mp3-library/mp3-library-ipc";
import type { FilesToSendSelection } from "@shared/mp3-library/send-when-ready";
import { getPreloadApi } from "./preload-api-access";

/** Calls the listener with the MP3 libraries' status, and again after every change. */
export function subscribeToMp3LibrariesStatus(
  listener: (status: Mp3LibrariesStatus) => void,
): Unsubscribe {
  return getPreloadApi().mp3Library.subscribeToStatus(listener);
}

/**
 * Looks up the library that a link leads to, which someone else shares. Fails with the reason it can't be
 * added, in plain words.
 */
export function lookUpSharedMp3Library(link: string): Promise<Outcome<FoundLibraryPlace>> {
  return getPreloadApi().mp3Library.lookUpPlace("sharedWithMe", link);
}

/**
 * Adds an MP3 library: its place and its name, and the channels whose files go to it too from now on. Fails
 * with the reason the place or the name can't be used, in plain words.
 */
export function addMp3Library(library: NewMp3Library): Promise<Outcome<string>> {
  return getPreloadApi().mp3Library.addLibrary(library);
}

/** Gives an MP3 library another name. Fails with the reason it can't be used, in plain words. */
export function renameMp3Library(libraryId: string, name: string): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.renameLibrary(libraryId, name);
}

/**
 * Forgets an MP3 library; its files stay where they are. Fails with the reason it can't be done now, in
 * plain words.
 */
export function removeMp3Library(libraryId: string): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.removeLibrary(libraryId);
}

/**
 * Lets the user pick an MP3 library's folder in a folder dialog. Fails with the reason the picked folder
 * can't be used, in plain words; picking nothing is no failure.
 */
export function chooseMp3LibraryFolder(libraryId: string): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.chooseFolder(libraryId);
}

/**
 * Makes a folder for an MP3 library whose own isn't there any more. Fails with the reason it can't be made,
 * in plain words.
 */
export function makeMp3LibraryFolder(libraryId: string): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.makeFolder(libraryId);
}

/**
 * Lets whoever has a link see and download an MP3 library's files, also those that come later; returns the
 * link. Fails with the reason that can't be changed now, in plain words.
 */
export function shareMp3Library(libraryId: string): Promise<Outcome<string>> {
  return getPreloadApi().mp3Library.shareLibrary(libraryId);
}

/**
 * Takes back what `shareMp3Library` allows. Fails with the reason that can't be changed now, in plain words.
 */
export function stopSharingMp3Library(libraryId: string): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.stopSharingLibrary(libraryId);
}

/**
 * Has the files of exactly the given channels go to an MP3 library from now on. A channel that goes to no
 * other library keeps going to it.
 */
export function setMp3LibraryChannels(libraryId: string, channelIds: string[]): Promise<void> {
  return getPreloadApi().mp3Library.setLibraryChannels(libraryId, channelIds);
}

/** Says whether an MP3 library's new files are copied to another one by themselves, and to which. */
export function setMp3LibraryAutomaticCopying(
  libraryId: string,
  automaticCopying: AutomaticCopying,
): Promise<void> {
  return getPreloadApi().mp3Library.setAutomaticCopying(libraryId, automaticCopying);
}

/** Switches an MP3 library's `Send automatically`, for every file to send to it and the later ones. */
export function setMp3LibrarySentAutomatically(
  libraryId: string,
  isSentAutomatically: boolean,
): Promise<void> {
  return getPreloadApi().mp3Library.setSentAutomatically(libraryId, isSentAutomatically);
}

/**
 * Sends waiting files to an MP3 library now, named by their paths below the waiting folder (all of them
 * when null). Nothing is sent while the library isn't connected, or while a sending or an organizing of it
 * runs. How it goes and how it ended show in its status.
 */
export function sendFilesToMp3Library(
  libraryId: string,
  relativePaths: string[] | null,
): Promise<void> {
  return getPreloadApi().mp3Library.sendFiles(libraryId, relativePaths);
}

/**
 * Marks files of an MP3 library's To send list as sent automatically (once downloaded and the library is
 * connected), or takes that back.
 */
export function setFilesSentAutomatically(
  libraryId: string,
  files: FilesToSendSelection,
  isSentAutomatically: boolean,
): Promise<void> {
  return getPreloadApi().mp3Library.setFilesSentWhenReady(libraryId, files, isSentAutomatically);
}

/**
 * Stops the copying an MP3 library is busy with: a sending to it, or a copying between it and another one.
 * The file that is being copied is given up, and what was copied stays.
 */
export function stopMp3LibraryCopying(libraryId: string): Promise<void> {
  return getPreloadApi().mp3Library.stopCopying(libraryId);
}

/**
 * Takes files off an MP3 library's To send list without sending them, named by their paths below the
 * waiting folder; one that no other library waits for goes to the Recycle Bin. Fails with the reason some
 * couldn't be moved there, in plain words.
 */
export function deleteWaitingFiles(
  libraryId: string,
  relativePaths: string[],
): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.deleteWaitingFiles(libraryId, relativePaths);
}

/**
 * Returns what is in an MP3 library, by album; nothing while the library isn't connected. With `isReadAnew`
 * it is read now, as files may have been changed outside the app; without, a reading that runs already will
 * do too.
 */
export function listMp3LibraryContent(
  libraryId: string,
  isReadAnew: boolean,
): Promise<Mp3LibraryListing> {
  return getPreloadApi().mp3Library.listContent(libraryId, isReadAnew);
}

/**
 * Deletes files from an MP3 library, named by their paths below its folder. Fails with the reason some
 * couldn't be deleted, in plain words.
 */
export function deleteMp3LibraryFiles(
  libraryId: string,
  relativePaths: string[],
): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.deleteFiles(libraryId, relativePaths);
}

/**
 * Makes an MP3 library's folders and file names match its files' tags. Fails with the reason some files
 * couldn't be changed, in plain words.
 */
export function organizeMp3LibraryFiles(libraryId: string): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.organizeFiles(libraryId);
}
