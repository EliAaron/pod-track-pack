import { ipcRenderer } from "electron";
import type { Outcome } from "@shared/ipc/outcome";
import type { Mp3LibrariesStatus, Mp3LibraryListing } from "@shared/mp3-library/mp3-library";
import {
  MP3_LIBRARY_CHANNELS,
  type FoundLibraryPlace,
  type Mp3LibraryApi,
} from "@shared/mp3-library/mp3-library-ipc";
import { FollowedStatusChannel } from "./followed-status-channel";

const mp3LibrariesStatusChannel = new FollowedStatusChannel<Mp3LibrariesStatus>({
  requestStatus: MP3_LIBRARY_CHANNELS.requestStatus,
  statusChanged: MP3_LIBRARY_CHANNELS.statusChanged,
});

/** Renderer side of the MP3 library feature: forwards calls to the main process over IPC. */
export const mp3LibraryApi: Mp3LibraryApi = {
  subscribeToStatus: (listener) => mp3LibrariesStatusChannel.subscribe(listener),
  lookUpPlace: (kindId, address) =>
    requestOutcome<FoundLibraryPlace>(MP3_LIBRARY_CHANNELS.lookUpPlace, kindId, address),
  addLibrary: (library) => requestOutcome(MP3_LIBRARY_CHANNELS.addLibrary, library),
  renameLibrary: (libraryId, name) =>
    requestOutcome(MP3_LIBRARY_CHANNELS.renameLibrary, libraryId, name),
  removeLibrary: (libraryId) => requestOutcome(MP3_LIBRARY_CHANNELS.removeLibrary, libraryId),
  chooseFolder: (libraryId) => requestOutcome(MP3_LIBRARY_CHANNELS.chooseFolder, libraryId),
  makeFolder: (libraryId) => requestOutcome(MP3_LIBRARY_CHANNELS.makeFolder, libraryId),
  shareLibrary: (libraryId) => requestOutcome<string>(MP3_LIBRARY_CHANNELS.shareLibrary, libraryId),
  stopSharingLibrary: (libraryId) =>
    requestOutcome(MP3_LIBRARY_CHANNELS.stopSharingLibrary, libraryId),
  setLibraryChannels: (libraryId, channelIds) =>
    ipcRenderer.invoke(
      MP3_LIBRARY_CHANNELS.setLibraryChannels,
      libraryId,
      channelIds,
    ) as Promise<void>,
  setAutomaticCopying: (libraryId, automaticCopying) =>
    ipcRenderer.invoke(
      MP3_LIBRARY_CHANNELS.setAutomaticCopying,
      libraryId,
      automaticCopying,
    ) as Promise<void>,
  setSentAutomatically: (libraryId, isSentAutomatically) =>
    ipcRenderer.invoke(
      MP3_LIBRARY_CHANNELS.setSentAutomatically,
      libraryId,
      isSentAutomatically,
    ) as Promise<void>,
  sendFiles: (libraryId, relativePaths) =>
    ipcRenderer.invoke(MP3_LIBRARY_CHANNELS.sendFiles, libraryId, relativePaths) as Promise<void>,
  setFilesSentWhenReady: (libraryId, files, isSentWhenReady) =>
    ipcRenderer.invoke(
      MP3_LIBRARY_CHANNELS.setFilesSentWhenReady,
      libraryId,
      files,
      isSentWhenReady,
    ) as Promise<void>,
  stopCopying: (libraryId) =>
    ipcRenderer.invoke(MP3_LIBRARY_CHANNELS.stopCopying, libraryId) as Promise<void>,
  deleteWaitingFiles: (libraryId, relativePaths) =>
    requestOutcome(MP3_LIBRARY_CHANNELS.deleteWaitingFiles, libraryId, relativePaths),
  listContent: (libraryId, isReadAnew) =>
    ipcRenderer.invoke(
      MP3_LIBRARY_CHANNELS.listContent,
      libraryId,
      isReadAnew,
    ) as Promise<Mp3LibraryListing>,
  deleteFiles: (libraryId, relativePaths) =>
    requestOutcome(MP3_LIBRARY_CHANNELS.deleteFiles, libraryId, relativePaths),
  organizeFiles: (libraryId) => requestOutcome(MP3_LIBRARY_CHANNELS.organizeFiles, libraryId),
};

/** Makes a request that ends well or fails with a plain reason. */
function requestOutcome<TValue = void>(
  channel: string,
  ...requestArguments: unknown[]
): Promise<Outcome<TValue>> {
  return ipcRenderer.invoke(channel, ...requestArguments) as Promise<Outcome<TValue>>;
}
