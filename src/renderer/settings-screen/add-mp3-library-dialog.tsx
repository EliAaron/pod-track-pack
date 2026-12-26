import { FolderOpen } from "lucide-react";
import { MP3_LIBRARY_NAME_MAX_LENGTH } from "@shared/mp3-library/library-name";
import { useChannelOverviews } from "@/channels/channels-status";
import { CutOffText } from "@/components/cut-off-text";
import { FailureNote } from "@/components/failure-note";
import { GuardedButton } from "@/components/guarded-button";
import { LabeledField } from "@/components/labeled-field";
import { SettingNote } from "@/components/setting-note";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { usePlainRequest } from "@/hooks/use-plain-request";
import { addMp3Library } from "@/platform/mp3-library";
import { ChannelTickList } from "./channel-tick-list";
import { useNewMp3Library } from "./use-new-mp3-library";

/** Props of `AddMp3LibraryDialog`. */
interface AddMp3LibraryDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Adds an MP3 library: its folder, its name (the folder's own unless another is typed), and the channels
 * whose files go to it too, in one list. While it can't be added, the dialog stays open and says why.
 */
export function AddMp3LibraryDialog({ isOpen, onClose }: AddMp3LibraryDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(isNowOpen) => !isNowOpen && onClose()}>
      <DialogContent
        className="flex max-h-[calc(100vh-3rem)] flex-col gap-5"
        // A click beside the dialog doesn't throw what was filled in away
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Add library</DialogTitle>
          <DialogDescription>
            A folder on an MP3 player, a memory card, or this PC.
          </DialogDescription>
        </DialogHeader>
        <AddMp3LibraryForm onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

/** What is filled in and the dialog's buttons, built with each opening: they start empty. */
function AddMp3LibraryForm({ onClose }: Pick<AddMp3LibraryDialogProps, "onClose">) {
  const library = useNewMp3Library();
  const channels = useChannelOverviews().map(({ channel }) => channel);
  const { follow, isRunning, failureReason, forgetFailure } = usePlainRequest(
    "The library couldn't be added.",
  );
  const add = () => follow(addMp3Library(library.toNewLibrary()), onClose);
  // What was refused is about to be changed
  const chooseFolder = () => {
    forgetFailure();
    library.chooseFolder();
  };
  const changeName = (name: string) => {
    forgetFailure();
    library.setName(name);
  };
  return (
    <>
      <FolderField folderPath={library.folderPath} onChoose={chooseFolder} />
      <LabeledField label="Name">
        <Input
          dir="auto"
          value={library.name}
          maxLength={MP3_LIBRARY_NAME_MAX_LENGTH}
          placeholder="e.g. MP3 player"
          onChange={(event) => changeName(event.target.value)}
        />
      </LabeledField>
      {channels.length > 0 && (
        <div className="flex min-h-0 flex-col gap-3">
          <span className="text-muted-foreground">Channels</span>
          <SettingNote>Ticked channels are sent to this library too.</SettingNote>
          <ChannelTickList
            channels={channels}
            tickedIds={library.channelIds}
            onChange={library.setChannelIds}
          />
        </div>
      )}
      <DialogFooter className="sm:items-center">
        <span className="mr-auto min-w-0 wrap-anywhere">
          {failureReason && <FailureNote reason={failureReason} />}
        </span>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <GuardedButton problem={isRunning ? "Adding…" : library.problem} onClick={add}>
          Add
        </GuardedButton>
      </DialogFooter>
    </>
  );
}

/** Props of `FolderField`. */
interface FolderFieldProps {
  /** The chosen folder; empty for none yet. */
  folderPath: string;
  onChoose: () => void;
}

/** The new library's folder, after the button that chooses it in a Windows dialog. */
function FolderField({ folderPath, onChoose }: FolderFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-muted-foreground">Folder</span>
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={onChoose}>
          <FolderOpen />
          Choose…
        </Button>
        <span key={folderPath} className="min-w-0 flex-1 animate-in duration-standard fade-in">
          <CutOffText text={folderPath === "" ? "Not selected" : folderPath} direction="ltr" />
        </span>
      </div>
    </div>
  );
}
