import type { Channel } from "@shared/channels/channel";
import { closeChannelPage, openChannelPage } from "@/channels/open-channel";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { WithTooltip } from "@/components/with-tooltip";
import { removeChannel, saveChannel } from "@/platform/channels";
import { findChannelDraftProblem } from "./channel-drafts";
import { ChannelSettingsFields } from "./channel-settings-fields";
import { ChannelSourcesEditor } from "./channel-sources-editor";
import { useChannelDraft } from "./use-channel-draft";

/** Props of `ChannelEditorDialog`. */
interface ChannelEditorDialogProps {
  /** The channel to start from: an existing one, or a new one (see `createNewChannel`). */
  channel: Channel;
  /** True for a channel that is not saved yet. */
  isNew: boolean;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * The channel editor: the channel's settings and its sources with their filters, changed freely and
 * saved together with Save; Cancel leaves the channel as it was. An existing channel can be removed here.
 */
export function ChannelEditorDialog({ channel, isNew, isOpen, onClose }: ChannelEditorDialogProps) {
  const draft = useChannelDraft(channel);
  const problem = findChannelDraftProblem(draft.channel);

  const save = () => {
    saveChannel(draft.channel).catch((error: unknown) =>
      console.error("Could not save the channel.", error),
    );
    if (isNew) {
      openChannelPage(draft.channel.id);
    }
    onClose();
  };
  const remove = () => {
    removeChannel(channel.id).catch((error: unknown) =>
      console.error("Could not remove the channel.", error),
    );
    closeChannelPage();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(isNowOpen) => !isNowOpen && onClose()}>
      <DialogContent
        className="flex max-h-[calc(100vh-3rem)] flex-col gap-5 sm:max-w-3xl"
        // A click beside the dialog doesn't throw the changes away
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{isNew ? "New channel" : "Edit channel"}</DialogTitle>
          <DialogDescription>
            Your own named group of sources. Its episodes are tagged as one album.
          </DialogDescription>
        </DialogHeader>
        <div className="-mr-3 flex min-h-0 flex-col gap-6 overflow-y-auto pr-3">
          <ChannelSettingsFields draft={draft} />
          <ChannelSourcesEditor draft={draft} />
        </div>
        <DialogFooter className="sm:items-center sm:justify-between">
          {isNew ? <span /> : <RemoveChannelButton onRemove={remove} />}
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <SaveButton problem={problem} onSave={save} />
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Removes the channel after a second click. */
function RemoveChannelButton({ onRemove }: { onRemove: () => void }) {
  return (
    <ConfirmButton
      label="Remove this channel. What was downloaded from it stays remembered."
      confirmationText="Click again to remove the channel"
      onConfirm={onRemove}
      className="h-9 px-2.5 text-sm"
    >
      Remove channel
    </ConfirmButton>
  );
}

/** Props of `SaveButton`. */
interface SaveButtonProps {
  /** What keeps the channel from being saved, in plain words; null when nothing does. */
  problem: string | null;
  onSave: () => void;
}

/** The Save button; while something keeps the channel from being saved, it says what on hover. */
function SaveButton({ problem, onSave }: SaveButtonProps) {
  return (
    <WithTooltip text={problem ?? undefined} side="top">
      {/* The wrapper takes the mouse while the button itself is disabled */}
      <span>
        <Button disabled={problem !== null} onClick={onSave}>
          Save
        </Button>
      </span>
    </WithTooltip>
  );
}
