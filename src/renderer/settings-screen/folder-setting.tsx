import { FolderInput, FolderOpen, RotateCcw } from "lucide-react";
import { IconButton } from "@/components/icon-button";
import { WithTooltip } from "@/components/with-tooltip";
import { chooseFolder, openFolder } from "@/platform/folders";

/** Props of `FolderSetting`. */
interface FolderSettingProps {
  label: string;
  /** The chosen folder; empty while the default one is used. */
  chosenFolderPath: string;
  /** The folder used while none is chosen; undefined until it is known. */
  defaultFolderPath: string | undefined;
  /** Called with the newly chosen folder, or with an empty text to go back to the default one. */
  onChange: (folderPath: string) => void;
}

/**
 * A setting that is a folder: its name, the folder in use, and buttons to choose another in a Windows
 * dialog, to show it in Windows Explorer, and (once one was chosen) to go back to the default one.
 */
export function FolderSetting({
  label,
  chosenFolderPath,
  defaultFolderPath,
  onChange,
}: FolderSettingProps) {
  const folderPath = chosenFolderPath || defaultFolderPath;
  const choose = () => {
    chooseFolder(folderPath ?? "")
      .then((chosenPath) => {
        if (chosenPath !== null) {
          onChange(chosenPath);
        }
      })
      .catch((error: unknown) => console.error("Could not choose a folder.", error));
  };
  const open = () => {
    if (folderPath !== undefined) {
      openFolder(folderPath).catch((error: unknown) =>
        console.error("Could not open the folder.", error),
      );
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1">
        <WithTooltip text={folderPath} isShownOnlyWhenCutOff>
          <span className="min-w-0 flex-1 truncate">{folderPath ?? ""}</span>
        </WithTooltip>
        {chosenFolderPath !== "" && (
          <IconButton label="Use the default folder again" onClick={() => onChange("")}>
            <RotateCcw />
          </IconButton>
        )}
        <IconButton label="Show in Windows Explorer" onClick={open}>
          <FolderOpen />
        </IconButton>
        <IconButton label="Choose another folder" onClick={choose}>
          <FolderInput />
        </IconButton>
      </div>
    </div>
  );
}
