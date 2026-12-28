// A channel's videos are read a part at a time, from the last one added. How far down the list was read
// is kept as the number of its oldest videos not read yet: videos added since don't change it.

/** How many videos one request reads. */
const PART_VIDEO_COUNT = 300;

/** How many videos already read are read again, so none is missed where some were deleted meanwhile. */
const OVERLAP_VIDEO_COUNT = 20;

const LIST_STATE_KEYS = { totalCount: "totalCount", unreadCount: "unreadCount" } as const;

/** How far a channel's list was read. */
export interface ReadingState {
  /** How many videos the channel had. */
  totalCount: number;
  /** How many of its oldest ones were not read yet. */
  unreadCount: number;
}

/** A part of a channel's list, counted from the last video added. */
interface ListPart {
  startIndex: number;
  count: number;
}

/** The part with the channel's latest videos. */
export const LATEST_PART: ListPart = { startIndex: 0, count: PART_VIDEO_COUNT };

/** Returns the part that goes on from where the list was read to. */
export function getOlderPart({ totalCount, unreadCount }: ReadingState): ListPart {
  const startIndex = Math.max(0, totalCount - unreadCount - OVERLAP_VIDEO_COUNT);
  return { startIndex, count: PART_VIDEO_COUNT };
}

/**
 * Returns how far the list was read once a part of it came.
 *
 * @param previous How far it was read before; null for a list not read yet.
 * @param part Where the part began, and how many videos came with it and are in the whole list.
 */
export function advanceReading(
  previous: ReadingState | null,
  part: { startIndex: number; listedCount: number; totalCount: number },
): ReadingState {
  const { startIndex, listedCount, totalCount } = part;
  const countBelowPart = Math.max(0, totalCount - startIndex - listedCount);
  return {
    totalCount,
    unreadCount: Math.min(countBelowPart, previous?.unreadCount ?? countBelowPart),
  };
}

/** Reads the state kept with a source's list; null where there is none. */
export function readReadingState(listState: Readonly<Record<string, string>>): ReadingState | null {
  const totalCount = Number(listState[LIST_STATE_KEYS.totalCount]);
  const unreadCount = Number(listState[LIST_STATE_KEYS.unreadCount]);
  return Number.isInteger(totalCount) && Number.isInteger(unreadCount)
    ? { totalCount, unreadCount }
    : null;
}

/** Returns a state in the form it is kept in with a source's list. */
export function toListState({ totalCount, unreadCount }: ReadingState): Record<string, string> {
  return {
    [LIST_STATE_KEYS.totalCount]: String(totalCount),
    [LIST_STATE_KEYS.unreadCount]: String(unreadCount),
  };
}
