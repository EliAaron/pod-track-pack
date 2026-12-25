import { useRef, useState, type ReactNode } from "react";
import { cn } from "cn";
import { MOTION_MILLISECONDS } from "@shared/motion/motion";
import { ContentHeightSlot } from "@/components/content-height-slot";
import { SelectionBar } from "@/components/selection-bar";
import { useHeldOn } from "@/hooks/use-held-on";
import { useNaturalHeightWatch } from "@/hooks/use-natural-height-watch";
import { areAllFilesLeaving, type FileSectionId } from "./mp3-library-list-entries";
import { SectionHeading, type SectionHeadingProps } from "./section-heading";
import { SectionRows } from "./section-rows";

/**
 * How tall a list is: it takes the room the screen's other parts leave ("rest"), or it is as tall as its
 * rows need ("content"), at most a share of the room where another list shows below it ("contentShare").
 */
export type SectionHeight = "rest" | "content" | "contentShare";

/**
 * The largest height of a list that is as tall as its rows need while another list shows below it, as a
 * share of the room.
 */
const CONTENT_HEIGHT_SHARE = 0.4;

/** Props of `FileListSection`. */
interface FileListSectionProps extends Omit<SectionHeadingProps, "isToSend"> {
  sectionId: FileSectionId;
  /** The buttons that act on the ticked files, in a bar under the heading while files are ticked. */
  selectionActions: ReactNode;
  height: SectionHeight;
  /** How many of the files to send will join each album, by `toAlbumKey`; none when not given. */
  toSendCounts?: ReadonlyMap<string, number>;
}

/**
 * One of the MP3 library screen's lists in a box of its own: its heading (see `SectionHeading`), a bar for
 * its ticked files while there are any (see `SelectionBar`), and under them its rows, which scroll (see
 * `SectionRows`). A list as tall as its rows need opens, shrinks as rows
 * leave, and closes with its last row, all smoothly; the files to send have a blue edge.
 */
export function FileListSection({ height, ...box }: FileListSectionProps) {
  const [naturalHeightPixels, setNaturalHeightPixels] = useState<number | null>(null);
  const { albums, leavingKeys } = box.files;
  // Rows that left are followed by the others gliding into place: the height goes along at their pace
  const isFollowingGlide = useHeldOn(leavingKeys.size > 0, MOTION_MILLISECONDS.automatic);
  if (height === "rest") {
    return <SectionBox {...box} />;
  }
  const hasFiles = albums.length > 0;
  return (
    <ContentHeightSlot
      contentHeightPixels={hasFiles ? naturalHeightPixels : 0}
      maxHeightShare={height === "contentShare" ? CONTENT_HEIGHT_SHARE : undefined}
      isFollowingGlide={isFollowingGlide}
    >
      {hasFiles && <SectionBox {...box} onNaturalHeightChange={setNaturalHeightPixels} />}
    </ContentHeightSlot>
  );
}

/** Props of `SectionBox`. */
interface SectionBoxProps extends Omit<FileListSectionProps, "height"> {
  /** Called with how tall the box is when nothing limits it, in pixels, now and whenever that changes. */
  onNaturalHeightChange?: (heightPixels: number) => void;
}

/**
 * A list's box: its heading, the bar for its ticked files, and its scrolling rows. It fades in, and out
 * while its last files leave.
 */
function SectionBox({
  sectionId,
  files,
  toSendCounts,
  selectionActions,
  onNaturalHeightChange,
  ...heading
}: SectionBoxProps) {
  const boxRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  useNaturalHeightWatch(
    { boxRef, fixedPartRef: headingRef, scrolledContentRef: rowsRef },
    onNaturalHeightChange,
  );
  const { albums, leavingKeys, sending } = files;
  const isToSend = sectionId === "toSend";
  const isLeaving = areAllFilesLeaving(albums, leavingKeys);
  // After a sending's last file the box stays for the glow of the file's row, as the row itself does
  const isLeavingSent = isToSend && [...leavingKeys].every((key) => sending.sentKeys.has(key));
  return (
    <section
      ref={boxRef}
      aria-label={heading.title}
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-white/10 transition-opacity duration-standard",
        isToSend && "border-l-2 border-l-sky-400/70",
        !isLeaving && "animate-in fade-in",
        isLeaving && (isLeavingSent ? "animate-row-sent-leave" : "opacity-0"),
      )}
    >
      <div ref={headingRef} className="shrink-0">
        <SectionHeading files={files} isToSend={isToSend} {...heading} />
        <SelectionBar
          selectedCount={files.ticks.tickedFiles.length}
          onClear={files.ticks.clearTicks}
        >
          {selectionActions}
        </SelectionBar>
      </div>
      <SectionRows
        sectionId={sectionId}
        files={files}
        toSendCounts={toSendCounts}
        rowsRef={rowsRef}
      />
    </section>
  );
}
