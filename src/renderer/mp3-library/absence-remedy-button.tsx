import { FolderOpen, FolderPlus } from "lucide-react";
import { RequestButton } from "@/components/request-button";
import { GoogleSignInButton } from "@/google-account/google-sign-in-button";
import { usePlainRequest } from "@/hooks/use-plain-request";
import { makeMp3LibraryFolder } from "@/platform/mp3-library";
import { useMp3LibraryId } from "./mp3-library-id";
import { useMp3LibraryStatus } from "./mp3-library-status";
import { useChooseMp3LibraryFolder } from "./use-choose-mp3-library-folder";

/** Props of `AbsenceRemedyButton`. */
interface AbsenceRemedyButtonProps {
  /** Where the button and what shows under it stand in their column, e.g. "items-end". */
  className?: string;
}

/**
 * The button for what the user can do about the MP3 library that isn't connected (see `AbsenceRemedy`);
 * nothing where there is nothing. Why it didn't work shows under it.
 */
export function AbsenceRemedyButton({ className }: AbsenceRemedyButtonProps) {
  const remedy = useMp3LibraryStatus((status) => status.absenceRemedy);
  switch (remedy) {
    case "chooseFolder":
      return <ChooseFolderButton className={className} />;
    case "makeFolder":
      return <MakeFolderButton className={className} />;
    case "signIn":
      return <GoogleSignInButton className={className} />;
    case null:
      return null;
  }
}

/** Lets the user choose the MP3 library's folder in a folder dialog. */
function ChooseFolderButton({ className }: AbsenceRemedyButtonProps) {
  const { chooseFolder, isChoosing, failureReason } = useChooseMp3LibraryFolder();
  return (
    <RequestButton
      icon={FolderOpen}
      label="Choose folder…"
      onClick={chooseFolder}
      isRunning={isChoosing}
      failureReason={failureReason}
      className={className}
    />
  );
}

/** Makes a folder for the MP3 library, where the app does that itself. */
function MakeFolderButton({ className }: AbsenceRemedyButtonProps) {
  const libraryId = useMp3LibraryId();
  const { follow, isRunning, failureReason } = usePlainRequest("The folder couldn't be created.");
  return (
    <RequestButton
      icon={FolderPlus}
      label="Create folder"
      onClick={() => follow(makeMp3LibraryFolder(libraryId))}
      isRunning={isRunning}
      failureReason={failureReason}
      className={className}
    />
  );
}
