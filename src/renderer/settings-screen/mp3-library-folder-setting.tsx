import { FolderInput } from "lucide-react";
import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { IconButton } from "@/components/icon-button";
import { WithTooltip } from "@/components/with-tooltip";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { useChooseMp3LibraryFolder } from "@/mp3-library/use-choose-mp3-library-folder";
import { SettingFailure } from "./setting-failure";

/**
 * The MP3 library's folder: where it is now (or that the MP3 library isn't connected), and a button to
 * choose it in a Windows dialog. When the picked folder can't be the MP3 library's, the reason shows under it.
 */
export function Mp3LibraryFolderSetting() {
  const status = useMp3LibraryStatus();
  const { chooseFolder, isChoosing, failureReason } = useChooseMp3LibraryFolder();
  const folderText = status.isKnown ? describeMp3LibraryFolder(status) : "";
  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted-foreground">Folder</span>
      <div className="flex items-center gap-1">
        <WithTooltip text={folderText} isShownOnlyWhenCutOff>
          <span
            key={folderText}
            dir="auto"
            className="min-w-0 flex-1 animate-in truncate duration-standard fade-in"
          >
            {folderText}
          </span>
        </WithTooltip>
        <IconButton label="Choose folder" isDisabled={isChoosing} onClick={chooseFolder}>
          <FolderInput />
        </IconButton>
      </div>
      <SettingFailure reason={failureReason} />
    </div>
  );
}

/** Writes where the MP3 library's folder is, or why that can't be said. */
function describeMp3LibraryFolder(status: Mp3LibraryStatus): string {
  if (status.chosenPathBelowDrive === null) {
    return "Not selected";
  }
  if (status.folderPath !== null) {
    return status.folderPath;
  }
  return status.chosenPathBelowDrive === ""
    ? "Not connected"
    : `Not connected (${status.chosenPathBelowDrive})`;
}
