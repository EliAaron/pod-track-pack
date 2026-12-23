import type { ReactNode } from "react";
import { cn } from "cn";
import { LIST_ENTRY_ID_ATTRIBUTE } from "@/components/glide-into-place";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import { formatCount, formatSize } from "@/format/formats";
import { sumSizes } from "@/format/sum-sizes";
import type { OptionIcon } from "@/settings/setting-options";
import { toAlbumKey } from "./album-key";
import type { ListedFiles } from "./listed-files";
import { Mp3LibraryAlbumRows } from "./mp3-library-album-rows";
import {
  areAllFilesLeaving,
  getSectionEntryId,
  type FileSectionId,
} from "./mp3-library-list-entries";
import { useAlbumChannels } from "./use-album-channels";
import type { CollapsedAlbums } from "./use-collapsed-albums";

/** Props of `FileListSection`. */
interface FileListSectionProps {
  sectionId: FileSectionId;
  /** The section's name, e.g. "To send". */
  title: string;
  icon: OptionIcon;
  files: ListedFiles;
  collapsedAlbums: CollapsedAlbums;
  /** How many of the files to send will join each album, by `toAlbumKey`; none when not given. */
  arrivingCounts?: ReadonlyMap<string, number>;
  /** A line after the section's name, e.g. a warning. */
  note?: ReactNode;
  /** The section's buttons, at its heading's right. */
  actions: ReactNode;
}

/**
 * A section of the MP3 library screen's list: its heading (its name, how many files, what they take, a tick
 * box for all of them, and its buttons), which stays in view while its files scroll by, and its albums. The
 * files to send have a blue edge.
 */
export function FileListSection({
  sectionId,
  title,
  icon,
  files,
  collapsedAlbums,
  arrivingCounts,
  note,
  actions,
}: FileListSectionProps) {
  const { albums, leavingPaths, ticks } = files;
  const findAlbumChannel = useAlbumChannels();
  const isLeaving = areAllFilesLeaving(albums, leavingPaths);
  return (
    <section
      aria-label={title}
      className={cn(
        "border-l-2 transition-opacity duration-standard",
        sectionId === "toSend" ? "border-sky-400/70" : "border-transparent",
        isLeaving && "opacity-0",
      )}
    >
      <SectionHeading
        sectionId={sectionId}
        title={title}
        icon={icon}
        files={files}
        note={note}
        actions={actions}
      />
      {albums.map((album) => (
        <Mp3LibraryAlbumRows
          key={album.name}
          sectionId={sectionId}
          album={album}
          tickedPaths={ticks.tickedPaths}
          leavingPaths={leavingPaths}
          onFilesTicked={ticks.setFilesTicked}
          channel={findAlbumChannel(album.name)}
          arrivingCount={arrivingCounts?.get(toAlbumKey(album.name)) ?? 0}
          isCollapsed={collapsedAlbums.collapsedNames.has(album.name)}
          onCollapsedToggle={() => collapsedAlbums.toggleAlbum(album.name)}
        />
      ))}
    </section>
  );
}

/** A section's heading, which stays at the list's top while the section's files scroll by under it. */
function SectionHeading({
  sectionId,
  title,
  icon,
  files: { albums, ticks },
  note,
  actions,
}: Omit<FileListSectionProps, "collapsedAlbums" | "arrivingCounts">) {
  const sectionFiles = albums.flatMap((album) => album.files);
  const isToSend = sectionId === "toSend";
  const Icon = icon;
  return (
    <div
      {...{ [LIST_ENTRY_ID_ATTRIBUTE]: getSectionEntryId(sectionId) }}
      className="sticky top-0 z-10 bg-background"
    >
      <div
        className={cn(
          "flex min-h-11 items-center gap-3 border-b border-white/10 py-1.5 pr-2 pl-2.5",
          isToSend ? "bg-sky-300/10" : "bg-white/5",
        )}
      >
        <TickAllCheckbox
          label={`All files: ${title}`}
          showsLabel={false}
          tickedCount={ticks.tickedFiles.length}
          totalCount={sectionFiles.length}
          onChange={(isTicked) =>
            ticks.setFilesTicked(
              sectionFiles.map((file) => file.relativePath),
              isTicked,
            )
          }
        />
        <Icon className={cn("size-4", isToSend ? "text-sky-300" : "text-muted-foreground")} />
        <h2 className="font-medium whitespace-nowrap">{title}</h2>
        <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
          {formatCount(sectionFiles.length, "file")} · {formatSize(sumSizes(sectionFiles))}
        </span>
        <span className="min-w-0 flex-1 truncate">{note}</span>
        <span className="flex shrink-0 items-center gap-2">{actions}</span>
      </div>
    </div>
  );
}
