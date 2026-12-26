import { useShallow } from "zustand/react/shallow";
import {
  UNKNOWN_MP3_LIBRARY_STATUS,
  type Mp3LibrariesStatus,
  type Mp3LibraryStatus,
} from "@shared/mp3-library/mp3-library";
import { subscribeToMp3LibrariesStatus } from "@/platform/mp3-library";
import { createFollowedStatus } from "@/state/followed-status";
import { useMp3LibraryId } from "./mp3-library-id";

const followedStatus = createFollowedStatus<Mp3LibrariesStatus>(subscribeToMp3LibrariesStatus, {
  libraries: [],
});

/**
 * Returns the MP3 libraries' status, in the order they were added, kept up to date with the main process;
 * none until it has arrived.
 */
export function useMp3Libraries(): Mp3LibraryStatus[] {
  return followedStatus.useStatus((status) => status.libraries);
}

/** Returns the MP3 libraries' ids, in the order they were added; the same list until it changes. */
export function useMp3LibraryIds(): string[] {
  return followedStatus.useStatus(
    useShallow((status: Mp3LibrariesStatus) => status.libraries.map(({ id }) => id)),
  );
}

/**
 * Returns the status of the MP3 library the component is about (see `useMp3LibraryId`), or the part of it
 * that `select` picks, kept up to date with the main process; the component redraws when what it returns
 * changes. Until the library was looked for, the status says so (`isKnown`).
 */
export function useMp3LibraryStatus(): Mp3LibraryStatus;
export function useMp3LibraryStatus<TPart>(select: (status: Mp3LibraryStatus) => TPart): TPart;
export function useMp3LibraryStatus<TPart>(
  select?: (status: Mp3LibraryStatus) => TPart,
): Mp3LibraryStatus | TPart {
  const libraryId = useMp3LibraryId();
  return followedStatus.useStatus((status) => {
    const library = findLibrary(status, libraryId);
    return select ? select(library) : library;
  });
}

/** Returns an MP3 library's latest status, outside a component's drawing (e.g. when a reading starts). */
export function getMp3LibraryStatus(libraryId: string): Mp3LibraryStatus {
  return findLibrary(followedStatus.getStatus(), libraryId);
}

/** Finds a library's status; one that isn't there (not yet, or not any more) counts as not looked for yet. */
function findLibrary({ libraries }: Mp3LibrariesStatus, libraryId: string): Mp3LibraryStatus {
  return libraries.find(({ id }) => id === libraryId) ?? UNKNOWN_MP3_LIBRARY_STATUS;
}
