import { useShallow } from "zustand/react/shallow";
import {
  UNKNOWN_MP3_LIBRARY_STATUS,
  type Mp3LibrariesStatus,
  type Mp3LibraryStatus,
} from "@shared/mp3-library/mp3-library";
import type { Mp3LibraryKindId } from "@shared/mp3-library/mp3-library-kinds";
import { subscribeToMp3LibrariesStatus } from "@/platform/mp3-library";
import { createFollowedStatus } from "@/state/followed-status";
import { useMp3LibraryId } from "./mp3-library-id";

const followedStatus = createFollowedStatus<Mp3LibrariesStatus>(subscribeToMp3LibrariesStatus, {
  libraries: [],
  offeredKindIds: [],
});

/**
 * Returns the MP3 libraries' status, in the order they were added, kept up to date with the main process;
 * none until it has arrived.
 */
export function useMp3Libraries(): Mp3LibraryStatus[] {
  return followedStatus.useStatus((status) => status.libraries);
}

/** Returns the status of the MP3 libraries that files can be sent to, as `useMp3Libraries` does. */
export function useDestinationMp3Libraries(): Mp3LibraryStatus[] {
  return useListFromMp3Libraries(listDestinations);
}

/**
 * Returns a list that `listEntries` makes from the MP3 libraries' status, kept up to date with the main
 * process: the same list, and no redraw, until one of its entries is another.
 */
export function useListFromMp3Libraries<TEntry>(
  listEntries: (libraries: readonly Mp3LibraryStatus[]) => TEntry[],
): TEntry[] {
  return followedStatus.useStatus(
    useShallow((status: Mp3LibrariesStatus) => listEntries(status.libraries)),
  );
}

/** Returns the MP3 libraries' ids, in the order they were added; the same list until it changes. */
export function useMp3LibraryIds(): string[] {
  return useListFromMp3Libraries((libraries) => libraries.map(({ id }) => id));
}

/** Returns the ids of the MP3 libraries that files can be sent to, as `useMp3LibraryIds` does. */
export function useDestinationMp3LibraryIds(): string[] {
  return useListFromMp3Libraries((libraries) => listDestinations(libraries).map(({ id }) => id));
}

/** Returns the kinds an MP3 library can be added of; none until the status has arrived. */
export function useOfferedMp3LibraryKindIds(): Mp3LibraryKindId[] {
  return followedStatus.useStatus(
    useShallow((status: Mp3LibrariesStatus) => status.offeredKindIds),
  );
}

/** Returns the MP3 libraries' names, by their ids; the same object until one changes. */
export function useMp3LibraryNames(): Readonly<Record<string, string>> {
  return followedStatus.useStatus(
    useShallow((status: Mp3LibrariesStatus) =>
      Object.fromEntries(status.libraries.map(({ id, name }) => [id, name])),
    ),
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
  return useMp3LibraryStatusOf(useMp3LibraryId(), (status) => (select ? select(status) : status));
}

/** Returns the part of an MP3 library's status that `select` picks, as `useMp3LibraryStatus` does. */
export function useMp3LibraryStatusOf<TPart>(
  libraryId: string,
  select: (status: Mp3LibraryStatus) => TPart,
): TPart {
  return followedStatus.useStatus((status) => select(findLibrary(status, libraryId)));
}

/** Returns an MP3 library's latest status, outside a component's drawing (e.g. when a reading starts). */
export function getMp3LibraryStatus(libraryId: string): Mp3LibraryStatus {
  return findLibrary(followedStatus.getStatus(), libraryId);
}

function listDestinations(libraries: readonly Mp3LibraryStatus[]): Mp3LibraryStatus[] {
  return libraries.filter(({ abilities }) => !abilities.isReadOnly);
}

/** Finds a library's status; one that isn't there (not yet, or not any more) counts as not looked for yet. */
function findLibrary({ libraries }: Mp3LibrariesStatus, libraryId: string): Mp3LibraryStatus {
  return libraries.find(({ id }) => id === libraryId) ?? UNKNOWN_MP3_LIBRARY_STATUS;
}
