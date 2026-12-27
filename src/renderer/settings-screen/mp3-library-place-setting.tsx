import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { CutOffText } from "@/components/cut-off-text";
import { AbsenceRemedyButton } from "@/mp3-library/absence-remedy-button";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { Mp3LibraryFolderSetting } from "./mp3-library-folder-setting";

/** Where the MP3 library is: the folder the user chooses for it, or the place its kind has for it. */
export function Mp3LibraryPlaceSetting() {
  const canChooseFolder = useMp3LibraryStatus((status) => status.abilities.canChooseFolder);
  return canChooseFolder ? <Mp3LibraryFolderSetting /> : <Mp3LibraryLocation />;
}

/**
 * Where a library is whose place isn't chosen, e.g. "Google Drive · name@gmail.com"; while it isn't connected
 * why, with the button for what the user can do about that.
 */
function Mp3LibraryLocation() {
  const status = useMp3LibraryStatus();
  const text = status.isKnown ? describeLocation(status) : "";
  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted-foreground">Location</span>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <span key={text} className="min-w-0 animate-in duration-standard fade-in">
          <CutOffText text={text} direction="ltr" />
        </span>
        <AbsenceRemedyButton className="items-end" />
      </div>
    </div>
  );
}

function describeLocation({ presence, location, absenceReason }: Mp3LibraryStatus): string {
  return presence === "connected" ? location : (absenceReason ?? "Not connected");
}
