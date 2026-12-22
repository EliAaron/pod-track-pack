import { useMemo } from "react";
import type { OrganizingProgress, SendingProgress } from "@shared/player/player";
import { usePlayerStatus } from "./player-status";

/** What the player is busy with, as its notes show it: a sending to it, or an organizing of its files. */
export interface PlayerAction {
  kind: "sending" | "organizing";
  /** How far it is (0 to 1). */
  doneFraction: number;
  /** Which file it is at (from 1), of how many. */
  currentFileNumber: number;
  totalCount: number;
  /** The file it is at; empty once it is done with all. */
  currentFileName: string;
  /** For a sending: how much it has copied so far, and how much in all. Null for an organizing. */
  sizes: { doneBytes: number; totalBytes: number } | null;
}

/**
 * Returns what the player is busy with, kept up to date; null while it is idle. The same object comes
 * back until the player's work changes.
 */
export function usePlayerAction(): PlayerAction | null {
  const sending = usePlayerStatus((status) => status.sending);
  const organizing = usePlayerStatus((status) => status.organizing);
  return useMemo(() => {
    if (sending) {
      return describeSending(sending);
    }
    return organizing ? describeOrganizing(organizing) : null;
  }, [sending, organizing]);
}

function describeSending(sending: SendingProgress): PlayerAction {
  return {
    kind: "sending",
    doneFraction:
      sending.totalBytes > 0
        ? sending.sentBytes / sending.totalBytes
        : sending.sentCount / Math.max(1, sending.totalCount),
    currentFileNumber: Math.min(sending.sentCount + 1, sending.totalCount),
    totalCount: sending.totalCount,
    currentFileName: sending.currentFileName,
    sizes: { doneBytes: sending.sentBytes, totalBytes: sending.totalBytes },
  };
}

function describeOrganizing(organizing: OrganizingProgress): PlayerAction {
  return {
    kind: "organizing",
    doneFraction: organizing.doneFraction,
    currentFileNumber: Math.min(organizing.organizedCount + 1, organizing.totalCount),
    totalCount: organizing.totalCount,
    currentFileName: organizing.currentFileName,
    sizes: null,
  };
}
