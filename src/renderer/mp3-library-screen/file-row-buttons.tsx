import type { ReactNode } from "react";
import { cn } from "cn";
import { PageLinkButtons } from "@/components/page-link-buttons";
import { useIsNarrowList } from "@/mp3-library-lists/list-width";
import type { ListedFile } from "@/mp3-library-lists/listed-file";

/** Props of `FileRowButtons`. */
interface FileRowButtonsProps {
  file: ListedFile;
  /** True while the file is still copied into the list: it has nothing to act on yet. */
  isArriving?: boolean;
  /** What stands in a narrow list where the buttons are, also while they don't show. */
  sign?: ReactNode;
  /** The buttons that act on the file, before the ones of the page it came from. */
  children: ReactNode;
}

/**
 * The buttons of a file's row: the ones that act on it, and those of the page it came from (where its tags
 * hold the link). An arriving file's only keep their place. In a narrow list, which has them after the
 * file's name, they show over the name's end while the mouse is on the row or the focus in them.
 */
export function FileRowButtons({ file, isArriving = false, sign, children }: FileRowButtonsProps) {
  const isNarrow = useIsNarrowList();
  const actions = <span className="flex shrink-0 items-center gap-0.5">{children}</span>;
  if (isNarrow) {
    return (
      <span className="relative flex h-6 shrink-0 items-center">
        {sign}
        {!isArriving && (
          <ButtonsOverName>
            {actions}
            {file.pageUrl !== null && <PageLinkButtons url={file.pageUrl} size="small" />}
          </ButtonsOverName>
        )}
      </span>
    );
  }
  return (
    <>
      <span className={cn("flex shrink-0", isArriving && "invisible")} inert={isArriving}>
        {actions}
      </span>
      <PageLinkButtons url={file.pageUrl} size="small" />
    </>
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
