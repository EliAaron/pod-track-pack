import { memo } from "react";
import { Trash2 } from "lucide-react";
import { IconButton } from "@/components/icon-button";
import { FileRow } from "@/mp3-library-lists/file-row";
import type { FileRowState } from "@/mp3-library-lists/file-row-state";
import { FileRowButtons } from "./file-row-buttons";
import { PlannedChangesMark } from "./planned-changes-mark";
import type { FilesInLibrary } from "./use-files-in-library";

/** Props of `LibraryFileRow`. */
interface LibraryFileRowProps
  extends FileRowState, Pick<FilesInLibrary, "askToDelete" | "isDeletionBlocked"> {}

/** The row of one file in the MP3 library, with a Delete button and a mark when Organize would change it. */
function LibraryFileRow({ askToDelete, isDeletionBlocked, ...row }: LibraryFileRowProps) {
  const { file } = row;
  return (
    <FileRow
      {...row}
      buttons={
        <FileRowButtons file={file} isArriving={row.isArriving}>
          <IconButton
            label="Delete"
            size="small"
            isDisabled={isDeletionBlocked}
            onClick={() => askToDelete([file])}
          >
            <Trash2 />
          </IconButton>
        </FileRowButtons>
      }
      marks={
        file.plannedChanges && <PlannedChangesMark file={file} changes={file.plannedChanges} />
      }
    />
  );
}

/** `LibraryFileRow`, drawn again only when something on it changes. */
export const MemoizedLibraryFileRow = memo(LibraryFileRow);
