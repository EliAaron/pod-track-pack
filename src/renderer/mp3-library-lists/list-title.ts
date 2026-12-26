import { isolateDirection } from "@shared/text/text-direction";

/** What a list of files is called, e.g. "To send", or "In" and the MP3 library's name. */
export interface ListTitle {
  title: string;
  /** The MP3 library whose files they are, after the title; left out where the list isn't called by it. */
  libraryName?: string;
}

/** Writes what a list is called in one text, e.g. "In MP3 player". */
export function writeListTitle({ title, libraryName }: ListTitle): string {
  return libraryName === undefined ? title : `${title} ${isolateDirection(libraryName)}`;
}
