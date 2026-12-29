import { useState } from "react";
import { findFreeLibraryName, nameLibraryByFolder } from "@shared/mp3-library/library-name";
import { NO_AUTOMATIC_COPYING, type AutomaticCopying } from "@shared/mp3-library/mp3-library";
import type { FoundLibraryPlace, NewMp3Library } from "@shared/mp3-library/mp3-library-ipc";
import type { Mp3LibraryKindId } from "@shared/mp3-library/mp3-library-kinds";
import { useGoogleAccountStatus } from "@/google-account/google-account-status";
import {
  useImmediateLinkLookup,
  type ImmediateLinkLookup,
  type LinkLookupState,
} from "@/hooks/use-link-lookup";
import { useMp3Libraries } from "@/mp3-library/mp3-library-status";
import { chooseFolder } from "@/platform/folders";
import { lookUpSharedMp3Library } from "@/platform/mp3-library";

/** An MP3 library that is being filled in, with the ways it changes. */
interface NewMp3LibraryDraft extends Pick<KindPart, "isReadOnly"> {
  kindId: Mp3LibraryKindId;
  /** The folder of a library that is in one the user chooses; empty until one is chosen. */
  folderPath: string;
  /** The link of a library that someone shares, and what it leads to. */
  linkLookup: ImmediateLinkLookup<FoundLibraryPlace>;
  /** The name of the folder of a library in Google Drive: the typed one, or the library's name. */
  driveFolderName: string;
  /** Its name: the typed one, or a suggested one. */
  name: string;
  /** The ids of the channels whose files go to it too, where files can be sent to it. */
  channelIds: ReadonlySet<string>;
  /** Whether its new files are copied to another library by themselves, where it is read-only. */
  automaticCopying: AutomaticCopying;
  /** What is still missing, in plain words; null when nothing is. */
  problem: string | null;
  setKindId: (kindId: Mp3LibraryKindId) => void;
  /** Lets the user choose the folder in a Windows dialog. */
  chooseFolder: () => void;
  setDriveFolderName: (folderName: string) => void;
  setName: (name: string) => void;
  setChannelIds: (channelIds: ReadonlySet<string>) => void;
  setAutomaticCopying: (automaticCopying: AutomaticCopying) => void;
  /** Returns it as filled in, to add it. */
  toNewLibrary: () => NewMp3Library;
}

/** Keeps an MP3 library while it is filled in, from nothing. */
export function useNewMp3Library(): NewMp3LibraryDraft {
  const [kindId, setKindId] = useState<Mp3LibraryKindId>("folder");
  const [folderPath, setFolderPath] = useState("");
  const linkLookup = useImmediateLinkLookup(lookUpSharedMp3Library);
  const [typedDriveFolderName, setDriveFolderName] = useState<string | null>(null);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [channelIds, setChannelIds] = useState<ReadonlySet<string>>(new Set());
  const [automaticCopying, setAutomaticCopying] = useState(NO_AUTOMATIC_COPYING);
  const takenNames = useMp3Libraries().map((library) => library.name);
  const kindParts = useKindParts(folderPath, linkLookup);
  const { suggestedName, problem, isReadOnly } = kindParts[kindId];
  const name = typedName ?? findFreeLibraryName(suggestedName, takenNames);
  const driveFolderName = typedDriveFolderName ?? name;
  const addresses: Readonly<Record<Mp3LibraryKindId, string>> = {
    folder: folderPath,
    myGoogleDrive: driveFolderName.trim(),
    sharedWithMe: linkLookup.link.trim(),
  };

  const choose = () => {
    chooseFolder(folderPath)
      .then((chosenPath) => setFolderPath((currentPath) => chosenPath ?? currentPath))
      .catch((error: unknown) => console.error("Could not choose a folder.", error));
  };
  return {
    kindId,
    isReadOnly,
    folderPath,
    linkLookup,
    driveFolderName,
    name,
    channelIds,
    automaticCopying,
    problem: problem ?? (name.trim() === "" ? "Enter a name." : null),
    setKindId,
    chooseFolder: choose,
    setDriveFolderName,
    setName: setTypedName,
    setChannelIds,
    setAutomaticCopying,
    toNewLibrary: () => ({
      name,
      kindId,
      address: addresses[kindId],
      channelIds: isReadOnly ? [] : [...channelIds],
      automaticCopying: isReadOnly ? automaticCopying : NO_AUTOMATIC_COPYING,
    }),
  };
}

/** What a kind of library needs that others don't. */
interface KindPart {
  suggestedName: string;
  /** What is still missing of it, in plain words; null when nothing is. */
  problem: string | null;
  /** True where files can only be copied from it. */
  isReadOnly: boolean;
}

/** Returns what each kind of library needs, as far as it is filled in. */
function useKindParts(
  folderPath: string,
  { state }: ImmediateLinkLookup<FoundLibraryPlace>,
): Readonly<Record<Mp3LibraryKindId, KindPart>> {
  const isSignedInToGoogle = useGoogleAccountStatus().signInState === "signedIn";
  return {
    folder: {
      suggestedName: nameLibraryByFolder(folderPath),
      problem: folderPath === "" ? "Choose a folder." : null,
      isReadOnly: false,
    },
    myGoogleDrive: {
      suggestedName: "Google Drive",
      problem: isSignedInToGoogle ? null : "Sign in to Google.",
      isReadOnly: false,
    },
    sharedWithMe: {
      suggestedName: state.step === "found" ? state.found.name : "",
      problem: describeLinkProblem(state),
      isReadOnly: true,
    },
  };
}

/** Says what is still missing of a link that is to be looked up; null once it has led to something. */
function describeLinkProblem(state: LinkLookupState<unknown>): string | null {
  switch (state.step) {
    case "idle":
      return "Paste the link.";
    case "looking":
      return "Looking up link…";
    case "failed":
      return state.reason;
    case "found":
      return null;
  }
}
