import type { Outcome } from "@shared/ipc/outcome";
import type { Unsubscribe } from "@shared/ipc/subscription";
import type { AutomaticCopying, Mp3LibrariesStatus, Mp3LibraryListing } from "./mp3-library";
import type { Mp3LibraryKindId } from "./mp3-library-kinds";
import type { FilesToSendSelection } from "./send-when-ready";

/** IPC channel names for the MP3 library feature. */
export const MP3_LIBRARY_CHANNELS = {
  requestStatus: "mp3-library:request-status",
  statusChanged: "mp3-library:status-changed",
  lookUpPlace: "mp3-library:look-up-place",
  addLibrary: "mp3-library:add-library",
  renameLibrary: "mp3-library:rename-library",
  removeLibrary: "mp3-library:remove-library",
  chooseFolder: "mp3-library:choose-folder",
  makeFolder: "mp3-library:make-folder",
  shareLibrary: "mp3-library:share-library",
  stopSharingLibrary: "mp3-library:stop-sharing-library",
  setLibraryChannels: "mp3-library:set-library-channels",
  setAutomaticCopying: "mp3-library:set-automatic-copying",
  setSentAutomatically: "mp3-library:set-sent-automatically",
  sendFiles: "mp3-library:send-files",
  setFilesSentWhenReady: "mp3-library:set-files-sent-when-ready",
  stopCopying: "mp3-library:stop-copying",
  deleteWaitingFiles: "mp3-library:delete-waiting-files",
  listContent: "mp3-library:list-content",
  deleteFiles: "mp3-library:delete-files",
  organizeFiles: "mp3-library:organize-files",
} as const;

/** An MP3 library to add. */
export interface NewMp3Library {
  name: string;
  kindId: Mp3LibraryKindId;
  /**
   * What the user chose it by: a folder's path, a link, or the name of its folder in Google Drive (empty:
   * as the library is named).
   */
  address: string;
  /** The channels whose files go to it too from now on, by their ids; none for one that is read-only. */
  channelIds: string[];
  automaticCopying: AutomaticCopying;
}

/** A place that was looked up for an MP3 library to add. */
export interface FoundLibraryPlace {
  /** What it is called there. */
  name: string;
  /** Where it is (see `Mp3LibraryPlace.location`). */
  location: string;
  /** How many MP3 files it has now. */
  fileCount: number;
}

/**
 * The MP3 libraries, available to the renderer: their status, which there are, sending to them, and what
 * is in them. A request names the library it is about by its id.
 */
export interface Mp3LibraryApi {
  /** Calls the listener with the MP3 libraries' status, and again after every change. */
  subscribeToStatus(listener: (status: Mp3LibrariesStatus) => void): Unsubscribe;

  /**
   * Looks up the place of an MP3 library to add, by what the user chose it by (see `NewMp3Library.address`).
   * Fails with a plain reason when it can't be one. Only for a kind whose places are looked up.
   */
  lookUpPlace(kindId: Mp3LibraryKindId, address: string): Promise<Outcome<FoundLibraryPlace>>;

  /**
   * Adds an MP3 library; returns its id. Fails with a plain reason when it can't be where it was chosen to
   * be, or another library has its name.
   */
  addLibrary(library: NewMp3Library): Promise<Outcome<string>>;

  /** Gives an MP3 library another name. Fails with a plain reason when another one has it. */
  renameLibrary(libraryId: string, name: string): Promise<Outcome<void>>;

  /**
   * Forgets an MP3 library; its files stay where they are. Fails with a plain reason for the last one that
   * files can be sent to, and while files are copied or organized in it.
   */
  removeLibrary(libraryId: string): Promise<Outcome<void>>;

  /**
   * Lets the user pick the folder of an MP3 library of that kind in a folder dialog; the app then knows the
   * library by a small file it puts there. Fails with a plain reason when the picked folder can't be an MP3 library's;
   * closing the dialog without picking is no failure.
   */
  chooseFolder(libraryId: string): Promise<Outcome<void>>;

  /**
   * Makes a folder for an MP3 library whose own isn't there any more (see `AbsenceRemedy`). Fails with a
   * plain reason when it can't be made.
   */
  makeFolder(libraryId: string): Promise<Outcome<void>>;

  /**
   * Lets whoever has a link see and download an MP3 library's files, also those that come later; returns the
   * link. Fails with a plain reason when that can't be changed now.
   */
  shareLibrary(libraryId: string): Promise<Outcome<string>>;

  /** Takes back what `shareLibrary` allows. Fails with a plain reason when that can't be changed now. */
  stopSharingLibrary(libraryId: string): Promise<Outcome<void>>;

  /**
   * Has the files of exactly the given channels (named by their ids) go to an MP3 library from now on. A
   * channel that goes to no other library keeps going to it.
   */
  setLibraryChannels(libraryId: string, channelIds: string[]): Promise<void>;

  /**
   * Says whether an MP3 library's new files are copied to another one by themselves, and to which. When they
   * can't be, its status says why (`Mp3LibraryStatus.transferFailureReason`).
   */
  setAutomaticCopying(libraryId: string, automaticCopying: AutomaticCopying): Promise<void>;

  /**
   * Switches an MP3 library's `Send automatically`: marks every file to send to it "Send when ready", or
   * none, and the later ones too.
   */
  setSentAutomatically(libraryId: string, isSentAutomatically: boolean): Promise<void>;

  /**
   * Sends waiting files to an MP3 library now, named by their paths below the waiting folder (all of them
   * when null), in order, until all are sent or one doesn't fit. Nothing is sent while the library isn't
   * connected, or while a sending or an organizing of it runs. How it goes and how it ended show in the
   * status.
   */
  sendFiles(libraryId: string, relativePaths: string[] | null): Promise<void>;

  /**
   * Marks files of a To send list "Send when ready", or takes their marks back. A marked file is sent by
   * itself once it is downloaded and the MP3 library is connected; one whose mark is taken back waits
   * until it is sent by hand (one that is being copied is still sent).
   */
  setFilesSentWhenReady(
    libraryId: string,
    files: FilesToSendSelection,
    isSentWhenReady: boolean,
  ): Promise<void>;

  /**
   * Stops the copying an MP3 library is busy with: a sending to it, or a copying between it and another one
   * (a Sync, a Copy, a Move). The file that is being copied is given up, and what was copied stays; its
   * status says how many files were left. What is sent or copied by itself then waits until the user sends
   * or copies by hand, or the library is connected anew.
   */
  stopCopying(libraryId: string): Promise<void>;

  /**
   * Takes files off an MP3 library's To send list without sending them, named by their paths below the
   * waiting folder; one that no other library waits for goes to the Recycle Bin. Fails with a plain reason
   * when some couldn't be moved there.
   */
  deleteWaitingFiles(libraryId: string, relativePaths: string[]): Promise<Outcome<void>>;

  /**
   * Returns what is in an MP3 library, by album; nothing while it isn't connected.
   *
   * @param isReadAnew True reads it now, as files may have been changed outside the app. False also takes a
   *   reading that runs already, unless the app changed something since that began.
   */
  listContent(libraryId: string, isReadAnew: boolean): Promise<Mp3LibraryListing>;

  /**
   * Deletes files from an MP3 library, named by their paths below its folder (`Mp3LibraryFile.relativePath`).
   * Fails with a plain reason when some couldn't be deleted.
   */
  deleteFiles(libraryId: string, relativePaths: string[]): Promise<Outcome<void>>;

  /**
   * Makes the planned changes of an MP3 library's files (see `Mp3LibraryFile.plannedChanges`), so its
   * folders and file names match the files' tags as the organizing settings say. How far it is shows in
   * the status. Fails with a plain reason when some files couldn't be changed.
   */
  organizeFiles(libraryId: string): Promise<Outcome<void>>;
}
