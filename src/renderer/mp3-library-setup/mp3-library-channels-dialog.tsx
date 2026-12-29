import { useState } from "react";
import { isolateDirection } from "@shared/text/text-direction";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { setMp3LibraryChannels } from "@/platform/mp3-library";
import { ChannelTickList } from "./channel-tick-list";
import { useMp3LibraryChannels } from "./use-mp3-library-channels";

/** Props of `Mp3LibraryChannelsDialog`. */
interface Mp3LibraryChannelsDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Chooses the channels whose files go to the MP3 library, in one list; Save applies the ticks. */
export function Mp3LibraryChannelsDialog({ isOpen, onClose }: Mp3LibraryChannelsDialogProps) {
  const libraryName = useMp3LibraryStatus((status) => status.name);
  return (
    <Dialog open={isOpen} onOpenChange={(isNowOpen) => !isNowOpen && onClose()}>
      <DialogContent className="flex max-h-[calc(100vh-3rem)] flex-col gap-5">
        <DialogHeader>
          <DialogTitle>{`Channels for ${isolateDirection(libraryName)}`}</DialogTitle>
          <DialogDescription>Applies to new downloads and to files not sent yet.</DialogDescription>
        </DialogHeader>
        <ChannelsForm onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

/** The ticks and the dialog's buttons, built with each opening: they start from the channels as they are. */
function ChannelsForm({ onClose }: Pick<Mp3LibraryChannelsDialogProps, "onClose">) {
  const libraryId = useMp3LibraryId();
  const { channels, chosenIds, exclusiveIds } = useMp3LibraryChannels();
  const [tickedIds, setTickedIds] = useState(chosenIds);
  const save = () => {
    setMp3LibraryChannels(libraryId, [...tickedIds]).catch((error: unknown) =>
      console.error("Could not change the MP3 library's channels.", error),
    );
    onClose();
  };
  return (
    <>
      <ChannelTickList
        channels={channels}
        tickedIds={tickedIds}
        lockedIds={exclusiveIds}
        lockReason="Goes to this library only"
        onChange={setTickedIds}
      />
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save}>Save</Button>
      </DialogFooter>
    </>
  );
}
