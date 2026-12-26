import { usePlainRequest } from "@/hooks/use-plain-request";
import { chooseMp3LibraryFolder } from "@/platform/mp3-library";
import { useMp3LibraryId } from "./mp3-library-id";

/** Choosing the MP3 library's folder: the way to start it, and how it stands. */
interface Mp3LibraryFolderChoice {
  /** Opens the folder dialog; the picked folder becomes the MP3 library's. */
  chooseFolder: () => void;
  /** True while the folder dialog is open. */
  isChoosing: boolean;
  /** Why the last picked folder couldn't be used, in plain words; null otherwise. */
  failureReason: string | null;
}

/** Returns a way to let the user choose the MP3 library's folder, and why the last choice was refused. */
export function useChooseMp3LibraryFolder(): Mp3LibraryFolderChoice {
  const libraryId = useMp3LibraryId();
  const { follow, isRunning, failureReason } = usePlainRequest("The folder couldn't be chosen.");
  return {
    chooseFolder: () => follow(chooseMp3LibraryFolder(libraryId)),
    isChoosing: isRunning,
    failureReason,
  };
}
