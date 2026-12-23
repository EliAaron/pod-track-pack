import type { Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";
import type { TickedMp3LibraryFiles } from "./use-ticked-mp3-library-files";

/** The files of one section of the MP3 library screen's list, as it shows them. */
export interface ListedFiles {
  albums: readonly Mp3LibraryAlbum[];
  /** The files whose rows fade out, about to leave the list. */
  leavingPaths: ReadonlySet<string>;
  ticks: TickedMp3LibraryFiles;
}
