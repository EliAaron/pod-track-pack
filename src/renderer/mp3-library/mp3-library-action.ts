import { useMemo } from "react";
import {
  readSendingDoneFraction,
  type OrganizingProgress,
  type SendingProgress,
} from "@shared/mp3-library/mp3-library";
import { isolateDirection } from "@shared/text/text-direction";
import type { WorkTimes } from "@shared/timing/work-times";
import { useMp3LibraryStatus } from "./mp3-library-status";

/** What the MP3 library is busy with, as its notes show it: a sending to it, or an organizing of its files. */
export interface Mp3LibraryAction {
  kind: "sending" | "organizing";
  /** What it is, with the library's name, e.g. "Sending to MP3 player". */
  title: string;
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
  const name = useMp3LibraryStatus((status) => status.name);
  const sending = useMp3LibraryStatus((status) => status.sending);
  const organizing = useMp3LibraryStatus((status) => status.organizing);
  return useMemo(() => {
    if (sending) {
      return describeSending(sending, name);
    }
    return organizing ? describeOrganizing(organizing, name) : null;
  }, [sending, organizing, name]);
}

function describeSending(sending: SendingProgress, libraryName: string): Mp3LibraryAction {
  return {
    kind: "sending",
    title: `Sending to ${isolateDirection(libraryName)}`,
    doneFraction: readSendingDoneFraction(sending),
    currentFileNumber: Math.min(sending.sentCount + 1, sending.totalCount),
    totalCount: sending.totalCount,
    currentFileName: sending.currentFileName,
    sizes: { doneBytes: sending.sentBytes, totalBytes: sending.totalBytes },
    times: sending.times,
  };
}

function describeOrganizing(organizing: OrganizingProgress, libraryName: string): Mp3LibraryAction {
  return {
    kind: "organizing",
    title: `Organizing ${isolateDirection(libraryName)}`,
    doneFraction: organizing.doneFraction,
    currentFileNumber: Math.min(organizing.organizedCount + 1, organizing.totalCount),
    totalCount: organizing.totalCount,
    currentFileName: organizing.currentFileName,
    sizes: null,
    times: organizing.times,
  };
}
