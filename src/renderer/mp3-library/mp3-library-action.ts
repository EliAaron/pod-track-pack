import { useMemo } from "react";
import {
  readSendingDoneFraction,
  type OrganizingProgress,
  type SendingProgress,
} from "@shared/mp3-library/mp3-library";
import type { WorkTimes } from "@shared/timing/work-times";
import { useMp3LibraryStatus } from "./mp3-library-status";

/** What the MP3 library is busy with, as its notes show it: a sending to it, or an organizing of its files. */
export interface Mp3LibraryAction {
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
  /** When it began and is expected to end. */
  times: WorkTimes;
}

/**
 * Returns what the MP3 library is busy with, kept up to date; null while it is idle. The same object comes
 * back until the MP3 library's work changes.
 */
export function useMp3LibraryAction(): Mp3LibraryAction | null {
  const sending = useMp3LibraryStatus((status) => status.sending);
  const organizing = useMp3LibraryStatus((status) => status.organizing);
  return useMemo(() => {
    if (sending) {
      return describeSending(sending);
    }
    return organizing ? describeOrganizing(organizing) : null;
  }, [sending, organizing]);
}

function describeSending(sending: SendingProgress): Mp3LibraryAction {
  return {
    kind: "sending",
    doneFraction: readSendingDoneFraction(sending),
    currentFileNumber: Math.min(sending.sentCount + 1, sending.totalCount),
    totalCount: sending.totalCount,
    currentFileName: sending.currentFileName,
    sizes: { doneBytes: sending.sentBytes, totalBytes: sending.totalBytes },
    times: sending.times,
  };
}

function describeOrganizing(organizing: OrganizingProgress): Mp3LibraryAction {
  return {
    kind: "organizing",
    doneFraction: organizing.doneFraction,
    currentFileNumber: Math.min(organizing.organizedCount + 1, organizing.totalCount),
    totalCount: organizing.totalCount,
    currentFileName: organizing.currentFileName,
    sizes: null,
    times: organizing.times,
  };
}
