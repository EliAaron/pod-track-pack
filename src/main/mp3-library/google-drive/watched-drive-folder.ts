import { net } from "electron";
import { NO_MP3_LIBRARY_PLACE, type Mp3LibraryPlace } from "@shared/mp3-library/mp3-library-kinds";
import { BackgroundAnswer } from "../../async/background-answer";
import type { StorageLook } from "../library-kind";

/** How long what Google said of a library's folder holds, before it is asked again. */
const FOLDER_THERE_HOLDS_MILLISECONDS = 5 * 60 * 1000;

/** The same while the folder can't be reached: it may be there again soon. */
const FOLDER_ABSENT_HOLDS_MILLISECONDS = 30 * 1000;

/** How a library's folder stands, as Google last said; there is no reason for its absence while it is there. */
export type DriveFolderState = Pick<
  Mp3LibraryPlace,
  "absenceReason" | "absenceRemedy" | "sharedLink"
>;

/** How it stands while the computer has no network: asked again as soon as there is one. */
const NO_NETWORK = describeAbsence("No connection");

/** A library's folder in Google Drive: how it stands there, which Google is asked for now and then. */
export class WatchedDriveFolder {
  private readonly state: BackgroundAnswer<DriveFolderState>;

  /**
   * @param askGoogle Asks how the folder stands. What goes wrong is an answer too, so it never fails.
   * @param onChanged Called when Google said something new of it.
   */
  constructor(askGoogle: () => Promise<DriveFolderState>, onChanged: () => void) {
    this.state = new BackgroundAnswer<DriveFolderState>({
      ask: askGoogle,
      getHoldingMilliseconds,
      onAnswered: onChanged,
    });
  }

  /** Returns how it last stood; null while that isn't known yet. */
  read(): DriveFolderState | null {
    if (!net.isOnline()) {
      this.state.note(NO_NETWORK);
      return NO_NETWORK;
    }
    return this.state.read();
  }

  /** Asks how it stands now. */
  ask(): Promise<DriveFolderState> {
    return this.state.ask();
  }

  /** Takes in how it stands, as the app changed that itself. */
  note(state: DriveFolderState): void {
    this.state.note(state);
  }

  /** Forgets how it stood: it will be another account's answer. */
  forget(): void {
    this.state.forget();
  }
}

/** Describes a folder that is there. */
export function describePresence(sharedLink: string | null): DriveFolderState {
  return { absenceReason: null, absenceRemedy: null, sharedLink };
}

/** Describes a folder that can't be reached, with why, and what the user can do about it. */
export function describeAbsence(
  absenceReason: string,
  absenceRemedy: DriveFolderState["absenceRemedy"] = null,
): DriveFolderState {
  return { absenceReason, absenceRemedy, sharedLink: null };
}

/** Describes a library in a folder of Google Drive by how that stands (null while it isn't known yet). */
export function describeFolderLook(
  state: DriveFolderState | null,
  { location, space }: Pick<StorageLook, "location" | "space">,
): StorageLook {
  const isConnected = state?.absenceReason === null;
  return {
    ...NO_MP3_LIBRARY_PLACE,
    ...state,
    isKnown: state !== null,
    presence: isConnected ? "connected" : "disconnected",
    location,
    space: isConnected ? space : null,
  };
}

function getHoldingMilliseconds(state: DriveFolderState): number {
  if (state === NO_NETWORK) {
    return 0;
  }
  return state.absenceReason === null
    ? FOLDER_THERE_HOLDS_MILLISECONDS
    : FOLDER_ABSENT_HOLDS_MILLISECONDS;
}
