import { createContext, use } from "react";

/**
 * Which MP3 library the components inside are about, by its id: each library's page, tab, and place in the
 * strip has its own (see `useMp3LibraryId`).
 */
export const Mp3LibraryIdContext = createContext<string | null>(null);

/** Returns the id of the MP3 library that the component is about: that of the page or part it is in. */
export function useMp3LibraryId(): string {
  const libraryId = use(Mp3LibraryIdContext);
  if (libraryId === null) {
    throw new Error("The component is not inside the part of an MP3 library.");
  }
  return libraryId;
}
