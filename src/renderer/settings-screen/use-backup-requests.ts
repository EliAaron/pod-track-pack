import { useState } from "react";
import type { BackupSummary } from "@shared/backup/backup-ipc";
import type { Outcome } from "@shared/ipc/outcome";
import { formatCount } from "@/format/formats";
import { restoreBackup, saveBackup } from "@/platform/backup";

/** How the last backup request ended, as its note says it. */
export interface BackupNote {
  text: string;
  isFailure: boolean;
}

/** The backup requests, and how the last one ended. */
interface BackupRequests {
  /** Null until a request has ended (one closed without choosing a file leaves it as it was). */
  note: BackupNote | null;
  /** Saves a backup to a file the user chooses. */
  save: () => void;
  /** Brings back a backup file the user chooses. */
  restore: () => void;
}

/** Makes the backup requests and keeps how the last one ended, in plain words. */
export function useBackupRequests(): BackupRequests {
  const [note, setNote] = useState<BackupNote | null>(null);

  /** Makes a request and notes how it ended; nothing is noted when no file was chosen. */
  const run = <TResult>(
    request: () => Promise<Outcome<TResult | null>>,
    describeResult: (result: TResult) => string,
  ) => {
    request()
      .then((outcome) => {
        if (!outcome.isSuccess) {
          setNote({ text: outcome.failureReason, isFailure: true });
        } else if (outcome.value !== null) {
          setNote({ text: describeResult(outcome.value), isFailure: false });
        }
      })
      .catch((error: unknown) => {
        console.error("The backup request failed.", error);
        setNote({ text: "The backup couldn't be done.", isFailure: true });
      });
  };

  return {
    note,
    save: () => run(saveBackup, (saved) => `Saved ${describeContent(saved)} to ${saved.filePath}.`),
    restore: () => run(restoreBackup, (restored) => `Brought back ${describeContent(restored)}.`),
  };
}

/** Writes what a backup holds, e.g. "8 channels and 240 remembered episodes". */
function describeContent({ channelCount, rememberedEpisodeCount }: BackupSummary): string {
  return `${formatCount(channelCount, "channel")} and ${formatCount(rememberedEpisodeCount, "remembered episode")}`;
}
