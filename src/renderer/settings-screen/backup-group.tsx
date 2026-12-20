import { cn } from "cn";
import { ConfirmButton } from "@/components/confirm-button";
import { SettingNote } from "@/components/setting-note";
import { Button } from "@/components/ui/button";
import { SettingsGroup } from "./settings-group";
import { useBackupRequests, type BackupNote } from "./use-backup-requests";

/**
 * The Settings screen's card for backups: saves the channels and the list of what was downloaded or
 * hidden to a file, and brings such a file back (after a second click, as it replaces the channels).
 */
export function BackupGroup() {
  const { note, save, restore } = useBackupRequests();
  return (
    <SettingsGroup title="Backup">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={save}>
          Save a backup
        </Button>
        <ConfirmButton
          label="Bring a backup back: its channels replace the current ones."
          confirmationText="Click again: the channels are replaced"
          onConfirm={restore}
          className="h-8 bg-secondary px-2.5 text-sm text-secondary-foreground"
        >
          Bring a backup back
        </ConfirmButton>
      </div>
      {note && <BackupRequestNote note={note} />}
      <SettingNote>
        A backup holds the channels with their sources and filters, and the list of what was
        downloaded or hidden.
      </SettingNote>
    </SettingsGroup>
  );
}

/** How the last backup request ended; fades in with every new ending. */
function BackupRequestNote({ note }: { note: BackupNote }) {
  return (
    <p
      key={note.text}
      role={note.isFailure ? "alert" : "status"}
      className={cn(
        "animate-in text-xs break-words duration-standard fade-in",
        note.isFailure ? "text-amber-300" : "text-emerald-300",
      )}
    >
      {note.text}
    </p>
  );
}
