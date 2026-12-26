import { create } from "zustand";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { keepEqualParts } from "./keep-equal-parts";

/** This window's copy of a status that the main process keeps and sends on every change. */
interface FollowedStatus<TStatus> {
  /** Returns the status, or the part of it that `select` picks; the component redraws when that changes. */
  useStatus: {
    (): TStatus;
    <TPart>(select: (status: TStatus) => TPart): TPart;
  };
  /** Returns the latest status, outside a component's drawing (e.g. in a click handler). */
  getStatus: () => TStatus;
  /**
   * Returns true once the main process's first answer has arrived (until then the status is the initial
   * one, which e.g. an empty list's note should not be shown for).
   */
  useHasArrived: () => boolean;
}

/**
 * Starts following a status of the main process (see `FollowedStatusChannel` in the preload script) and
 * keeps its latest value for every component of this window. The parts of it that a change leaves as they
 * were stay the same objects (see `keepEqualParts`). Create one per status, at module level.
 *
 * @param subscribe The platform function that follows the status.
 * @param initialStatus What the status is until the main process's first answer arrives.
 */
export function createFollowedStatus<TStatus>(
  subscribe: (listener: (status: TStatus) => void) => Unsubscribe,
  initialStatus: TStatus,
): FollowedStatus<TStatus> {
  const useStore = create<{ status: TStatus; hasArrived: boolean }>(() => ({
    status: initialStatus,
    hasArrived: false,
  }));
  subscribe((status) =>
    useStore.setState((current) => ({
      status: keepEqualParts(current.status, status),
      hasArrived: true,
    })),
  );

  function useStatus<TPart>(select?: (status: TStatus) => TPart): TStatus | TPart {
    return useStore((state) => (select ? select(state.status) : state.status));
  }
  return {
    useStatus,
    getStatus: () => useStore.getState().status,
    useHasArrived: () => useStore((state) => state.hasArrived),
  };
}
