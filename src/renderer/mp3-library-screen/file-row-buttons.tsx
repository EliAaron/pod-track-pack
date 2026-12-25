import type { ReactNode } from "react";
import { cn } from "cn";
import { PageLinkButtons } from "@/components/page-link-buttons";
import { FileRowActions, SentAutomaticallySign } from "./file-row-actions";
import type { ListedFile } from "./listed-file";

/** Props of `FileRowButtons` and `NarrowFileRowButtons`. */
interface FileRowButtonsProps {
  file: ListedFile;
  /** True for a file of the To send list; false for one in the MP3 library. */
  isToSend: boolean;
  /** True while the file is still copied into the list: it has nothing to act on yet. */
  isArriving: boolean;
  /** True while the file can't be deleted (e.g. another deletion runs). */
  isDeletionBlocked: boolean;
  /** Called to delete the file; the user is asked first. */
  onDelete: () => void;
}

/** A row's own buttons (see `FileRowActions`; an arriving file's only keep their place) and its page link's. */
export function FileRowButtons({ file, isArriving, ...actions }: FileRowButtonsProps) {
  return (
    <>
      <span className={cn("flex shrink-0", isArriving && "invisible")} inert={isArriving}>
        <FileRowActions file={file} {...actions} />
      </span>
      <PageLinkButtons url={file.pageUrl} size="small" />
    </>
  );
}

/**
 * The same buttons in a narrow list, after the file's name: they show over the name's end while the mouse
 * is on the row or the focus in them. A file that is sent automatically keeps the sign of it.
 */
export function NarrowFileRowButtons({ file, isArriving, ...actions }: FileRowButtonsProps) {
  return (
    <span className="relative flex h-6 shrink-0 items-center">
      {actions.isToSend && <SentAutomaticallySign file={file} />}
      {!isArriving && (
        <ButtonsOverName>
          <FileRowActions file={file} {...actions} />
          {file.pageUrl !== null && <PageLinkButtons url={file.pageUrl} size="small" />}
        </ButtonsOverName>
      )}
    </span>
  );
}

/** Lays buttons over what is before them; they fade in as the row (`group/file`) is pointed at. */
function ButtonsOverName({ children }: { children: ReactNode }) {
  return (
    <span className="absolute right-0 flex items-center gap-1 rounded-md bg-popover px-1 opacity-0 shadow-md transition-opacity duration-quick group-hover/file:opacity-100 focus-within:opacity-100">
      {children}
    </span>
  );
}
