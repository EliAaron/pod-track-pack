/**
 * The kinds of MP3 library, by where its files are: in a folder (on an MP3 player, a memory card, or the
 * computer), in the user's own Google Drive, or in someone else's, who shared them by a link.
 */
export const MP3_LIBRARY_KIND_IDS = ["folder", "myGoogleDrive", "sharedWithMe"] as const;

/** One of the kinds of MP3 library. */
export type Mp3LibraryKindId = (typeof MP3_LIBRARY_KIND_IDS)[number];

/** What sets a kind of MP3 library apart in what can be done with it: the kind itself says so. */
export interface Mp3LibraryAbilities {
  /** True where the user chooses the folder it is in, and can choose another one. */
  canChooseFolder: boolean;
  /** True where Organize brings its files in line with its rules. */
  canBeOrganized: boolean;
  /** True where it can be shared with others by a link. */
  canBeShared: boolean;
  /** True where its files can only be copied from it, as it is someone else's: no files are sent to it. */
  isReadOnly: boolean;
  /** Where a file deleted from it goes, e.g. "Google Drive's trash"; null where it is deleted for good. */
  trashName: string | null;
}

/** How an MP3 library stands: no place was chosen for it yet, it isn't connected, or it is. */
export type Mp3LibraryPresence = "notChosen" | "disconnected" | "connected";

/**
 * What the user can do about an MP3 library that isn't connected: choose its folder (again), have the app make
 * one anew, or sign in to its account (again).
 */
export type AbsenceRemedy = "chooseFolder" | "makeFolder" | "signIn";

/** Where an MP3 library is, and how it stands there. */
export interface Mp3LibraryPlace {
  presence: Mp3LibraryPresence;
  /**
   * Where it is, e.g. "F:\Podcasts"; while it isn't connected what is known of that, e.g. "Podcasts" for a
   * folder on whatever drive. Empty where there is nothing to say.
   */
  location: string;
  /** Why it isn't connected, where there is more to say than that, in plain words; null otherwise. */
  absenceReason: string | null;
  /** What the user can do about that in the app; null where there is nothing. */
  absenceRemedy: AbsenceRemedy | null;
  /** The link it is shared by; null while it isn't shared. */
  sharedLink: string | null;
}

/** Where a library is that no place was chosen for yet. */
export const NO_MP3_LIBRARY_PLACE: Mp3LibraryPlace = {
  presence: "notChosen",
  location: "",
  absenceReason: null,
  absenceRemedy: null,
  sharedLink: null,
};
