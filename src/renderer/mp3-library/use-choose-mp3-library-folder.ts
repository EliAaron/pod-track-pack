import { useState } from "react";
import { chooseMp3LibraryFolder } from "@/platform/mp3-library";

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
  const [isChoosing, setIsChoosing] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);

  const chooseFolder = () => {
    setIsChoosing(true);
    chooseMp3LibraryFolder()
      .then((outcome) => setFailureReason(outcome.isSuccess ? null : outcome.failureReason))
      .catch((error: unknown) => {
        console.error("Could not choose the MP3 library's folder.", error);
        setFailureReason("The folder couldn't be chosen.");
      })
      .finally(() => setIsChoosing(false));
  };

  return { chooseFolder, isChoosing, failureReason };
}
