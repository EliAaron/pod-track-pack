import { useState } from "react";
import { suggestMp3LibraryName } from "@shared/mp3-library/library-name";
import type { NewMp3Library } from "@shared/mp3-library/mp3-library-ipc";
import { useMp3Libraries } from "@/mp3-library/mp3-library-status";
import { chooseFolder } from "@/platform/folders";

/** An MP3 library that is being filled in, with the ways it changes. */
interface NewMp3LibraryDraft {
  /** Its folder; empty until one is chosen. */
  folderPath: string;
  /** Its name: the typed one, or the one its folder suggests. */
  name: string;
  /** The ids of the channels whose files go to it too. */
  channelIds: ReadonlySet<string>;
  /** What is still missing, in plain words; null when nothing is. */
  problem: string | null;
  /** Lets the user choose the folder in a Windows dialog. */
  chooseFolder: () => void;
  setName: (name: string) => void;
  setChannelIds: (channelIds: ReadonlySet<string>) => void;
  /** Returns it as filled in, to add it. */
  toNewLibrary: () => NewMp3Library;
}

/** Keeps an MP3 library while it is filled in, from nothing. */
export function useNewMp3Library(): NewMp3LibraryDraft {
  const [folderPath, setFolderPath] = useState("");
  const [typedName, setTypedName] = useState<string | null>(null);
  const [channelIds, setChannelIds] = useState<ReadonlySet<string>>(new Set());
  const takenNames = useMp3Libraries().map((library) => library.name);
  const name = typedName ?? suggestMp3LibraryName(folderPath, takenNames);

  const choose = () => {
    chooseFolder(folderPath)
      .then((chosenPath) => setFolderPath((currentPath) => chosenPath ?? currentPath))
      .catch((error: unknown) => console.error("Could not choose a folder.", error));
  };
  return {
    folderPath,
    name,
    channelIds,
    problem: findProblem(folderPath, name),
    chooseFolder: choose,
    setName: setTypedName,
    setChannelIds,
    toNewLibrary: () => ({ name, folderPath, channelIds: [...channelIds] }),
  };
}

function findProblem(folderPath: string, name: string): string | null {
  if (folderPath === "") {
    return "Choose a folder.";
  }
  return name.trim() === "" ? "Enter a name." : null;
}
