import { useCallback, useEffect, useMemo, useState } from "react";
import type { Outcome } from "@shared/ipc/outcome";
import { showFileInFolder } from "@/platform/folders";
import {
  deleteSavedFiles,
  playSavedFile,
  removeSavedFilesFromList,
  undoSavedFilesRemoval,
} from "@/platform/saved-files";

/** How long a removal from the list can be undone. */
const UNDO_MILLISECONDS = 7000;

/** What can be done with saved files. */
export interface SavedFileActions {
  /** Opens a file in the program Windows opens its kind with. */
  play: (fileId: string) => void;
  /** Shows a file in its folder, in Windows Explorer. */
  showInFolder: (filePath: string) => void;
  /** Takes files off the list; the files themselves stay. */
  removeFromList: (fileIds: string[]) => void;
  /** Moves files to the Recycle Bin. */
  deleteFiles: (fileIds: string[]) => void;
}

/** What can be done with saved files, and what became of the last thing done. */
interface SavedFileActionsState {
  /** The same object between redraws. */
  actions: SavedFileActions;
  /** Why the last action failed, in plain words; null when it didn't. */
  failureReason: string | null;
  /** How many files were just taken off the list, while that can be undone; null otherwise. */
  removedCount: number | null;
  undoRemoval: () => void;
}

/** Returns what can be done with saved files, and what became of the last thing done. */
export function useSavedFileActions(): SavedFileActionsState {
  const [failureReason, setFailureReason] = useState<string | null>(null);
  const [removal, setRemoval] = useState<{ count: number } | null>(null);

  useEffect(() => {
    if (removal === null) {
      return undefined;
    }
    const timer = setTimeout(() => setRemoval(null), UNDO_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [removal]);

  /** Lets a request run, and keeps why it failed. */
  const run = useCallback((request: Promise<Outcome<void> | void>) => {
    setFailureReason(null);
    request
      .then((outcome) => {
        if (outcome && !outcome.isSuccess) {
          setFailureReason(outcome.failureReason);
        }
      })
      .catch((error: unknown) => {
        console.error("A request about the saved files failed.", error);
        setFailureReason("The action failed.");
      });
  }, []);

  const actions = useMemo<SavedFileActions>(
    () => ({
      play: (fileId) => run(playSavedFile(fileId)),
      showInFolder: (filePath) => run(showFileInFolder(filePath)),
      removeFromList: (fileIds) => {
        run(removeSavedFilesFromList(fileIds));
        setRemoval({ count: fileIds.length });
      },
      deleteFiles: (fileIds) => run(deleteSavedFiles(fileIds)),
    }),
    [run],
  );

  const undoRemoval = () => {
    setRemoval(null);
    run(undoSavedFilesRemoval());
  };

  return { actions, failureReason, removedCount: removal?.count ?? null, undoRemoval };
}
