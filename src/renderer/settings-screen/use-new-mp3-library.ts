import { useState } from "react";
import { findFreeLibraryName, nameLibraryByFolder } from "@shared/mp3-library/library-name";
import type { NewMp3Library } from "@shared/mp3-library/mp3-library-ipc";
import type { Mp3LibraryKindId } from "@shared/mp3-library/mp3-library-kinds";
import { useGoogleAccountStatus } from "@/google-account/google-account-status";
import { useMp3Libraries } from "@/mp3-library/mp3-library-status";
import { chooseFolder } from "@/platform/folders";

/** An MP3 library that is being filled in, with the ways it changes. */
interface NewMp3LibraryDraft {
  kindId: Mp3LibraryKindId;
  /** The folder of a library that is in one the user chooses; empty until one is chosen. */
  folderPath: string;
  /** Its name: the typed one, or a suggested one. */
  name: string;
  /** The ids of the channels whose files go to it too. */
  channelIds: ReadonlySet<string>;
  /** What is still missing, in plain words; null when nothing is. */
  problem: string | null;
  setKindId: (kindId: Mp3LibraryKindId) => void;
  /** Lets the user choose the folder in a Windows dialog. */
  chooseFolder: () => void;
  setName: (name: string) => void;
  setChannelIds: (channelIds: ReadonlySet<string>) => void;
  /** Returns it as filled in, to add it. */
  toNewLibrary: () => NewMp3Library;
}

/** What a kind of library needs that others don't. */
interface KindPart extends Pick<NewMp3Library, "address"> {
  suggestedName: string;
  /** What is still missing of it, in plain words; null when nothing is. */
  problem: string | null;
}

/** Keeps an MP3 library while it is filled in, from nothing. */
export function useNewMp3Library(): NewMp3LibraryDraft {
  const [kindId, setKindId] = useState<Mp3LibraryKindId>("folder");
  const [folderPath, setFolderPath] = useState("");
  const [typedName, setTypedName] = useState<string | null>(null);
  const [channelIds, setChannelIds] = useState<ReadonlySet<string>>(new Set());
  const takenNames = useMp3Libraries().map((library) => library.name);
  const isSignedInToGoogle = useGoogleAccountStatus().signInState === "signedIn";
  const kindParts: Readonly<Record<Mp3LibraryKindId, KindPart>> = {
    folder: {
      address: folderPath,
      suggestedName: nameLibraryByFolder(folderPath),
      problem: folderPath === "" ? "Choose a folder." : null,
    },
    myGoogleDrive: {
      address: "",
      suggestedName: "Google Drive",
      problem: isSignedInToGoogle ? null : "Sign in to Google.",
    },
  };
  const { address, suggestedName, problem } = kindParts[kindId];
  const name = typedName ?? findFreeLibraryName(suggestedName, takenNames);

  const choose = () => {
    chooseFolder(folderPath)
      .then((chosenPath) => setFolderPath((currentPath) => chosenPath ?? currentPath))
      .catch((error: unknown) => console.error("Could not choose a folder.", error));
  };
  return {
    kindId,
    folderPath,
    name,
    channelIds,
    problem: problem ?? (name.trim() === "" ? "Enter a name." : null),
    setKindId,
    chooseFolder: choose,
    setName: setTypedName,
    setChannelIds,
    toNewLibrary: () => ({ name, kindId, address, channelIds: [...channelIds] }),
  };
}
