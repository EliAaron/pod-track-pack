import { useState } from "react";
import { choosePlayerFolder } from "@/platform/player";

/** Choosing the player's folder: the way to start it, and how it stands. */
interface PlayerFolderChoice {
  /** Opens the folder dialog; the picked folder becomes the player's. */
  chooseFolder: () => void;
  /** True while the folder dialog is open. */
  isChoosing: boolean;
  /** Why the last picked folder couldn't be used, in plain words; null otherwise. */
  failureReason: string | null;
}

/** Returns a way to let the user choose the player's folder, and why the last choice was refused. */
export function useChoosePlayerFolder(): PlayerFolderChoice {
  const [isChoosing, setIsChoosing] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);

  const chooseFolder = () => {
    setIsChoosing(true);
    choosePlayerFolder()
      .then((outcome) => setFailureReason(outcome.isSuccess ? null : outcome.failureReason))
      .catch((error: unknown) => {
        console.error("Could not choose the player's folder.", error);
        setFailureReason("The folder couldn't be chosen.");
      })
      .finally(() => setIsChoosing(false));
  };

  return { chooseFolder, isChoosing, failureReason };
}
