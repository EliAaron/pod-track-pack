import { MP3_LIBRARY_NAME_MAX_LENGTH } from "@shared/mp3-library/library-name";
import type { Mp3LibraryKindId } from "@shared/mp3-library/mp3-library-kinds";
import { useChannelOverviews } from "@/channels/channels-status";
import { FadingLayer } from "@/components/fading-layer";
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
import { AutomaticCopyingChoice } from "@/mp3-library/automatic-copying-choice";
import { addMp3Library } from "@/platform/mp3-library";
import { ChannelTickList } from "./channel-tick-list";
import { LibraryKindChoice } from "./library-kind-choice";
import { NewLibraryPlaceField } from "./new-library-place-field";
import { useNewMp3Library } from "./use-new-mp3-library";

/** What a library of each kind is, in one line each, so nothing moves when another kind is chosen. */
const KIND_DESCRIPTIONS: Readonly<Record<Mp3LibraryKindId, string>> = {
  folder: "A folder on an MP3 player, a memory card, or this PC.",
  myGoogleDrive: "A folder the app creates in your Google Drive.",
  sharedWithMe: "A Google Drive folder someone shares by link. Read-only.",
};

/** Props of `AddMp3LibraryDialog`. */
interface AddMp3LibraryDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Adds an MP3 library: its kind, where there is a choice, its place (in Google Drive a folder named as the
 * library, unless another name is typed), its name (a suggested one unless another is typed), and the channels whose files go to it too, in one list; for one that is read-only whether its new
 * files are copied to another library by themselves. While it can't be added, the dialog stays open and says
 * why.
 */
export function AddMp3LibraryDialog({ isOpen, onClose }: AddMp3LibraryDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(isNowOpen) => !isNowOpen && onClose()}>
      <DialogContent
        className="flex max-h-[calc(100vh-3rem)] flex-col gap-5 sm:max-w-lg"
        // A click beside the dialog doesn't throw what was filled in away
        onInteractOutside={(event) => event.preventDefault()}
      >
        <AddMp3LibraryForm onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

/** What is filled in and the dialog's buttons, built with each opening: they start empty. */
function AddMp3LibraryForm({ onClose }: Pick<AddMp3LibraryDialogProps, "onClose">) {
  const library = useNewMp3Library();
  const { follow, isRunning, failureReason, forgetFailure } = usePlainRequest(
    "The library couldn't be added.",
  );
  const add = () => follow(addMp3Library(library.toNewLibrary()), onClose);
  /** Changes something, which may be what was refused. */
  const change = (makeChange: () => void) => {
    forgetFailure();
    makeChange();
  };
  return (
    <>
      <DialogHeader>
        <DialogTitle>Add library</DialogTitle>
        <DialogDescription>{KIND_DESCRIPTIONS[library.kindId]}</DialogDescription>
      </DialogHeader>
      <LibraryKindChoice
        kindId={library.kindId}
        onChange={(kindId) => change(() => library.setKindId(kindId))}
      />
      <NewLibraryPlaceField
        kindId={library.kindId}
        folderPath={library.folderPath}
        onChooseFolder={() => change(library.chooseFolder)}
        driveFolderName={library.driveFolderName}
        libraryName={library.name}
        onDriveFolderNameChange={(name) => change(() => library.setDriveFolderName(name))}
        linkLookup={library.linkLookup}
        onLinkChange={(link) => change(() => library.linkLookup.setLink(link))}
      />
      <LabeledField label="Name">
        <Input
          dir="auto"
          value={library.name}
          maxLength={MP3_LIBRARY_NAME_MAX_LENGTH}
          placeholder="e.g. MP3 player"
          onChange={(event) => change(() => library.setName(event.target.value))}
        />
      </LabeledField>
      {/* Both in one place: the dialog keeps its height, whichever kind is chosen */}
      <div className="grid min-h-0 grid-rows-[minmax(0,1fr)]">
        <FadingLayer isShown={!library.isReadOnly} className="min-h-0 items-stretch">
          <NewLibraryChannels channelIds={library.channelIds} onChange={library.setChannelIds} />
        </FadingLayer>
        <FadingLayer isShown={library.isReadOnly} className="items-start">
          <AutomaticCopyingChoice
            automaticCopying={library.automaticCopying}
            onChange={library.setAutomaticCopying}
          />
        </FadingLayer>
      </div>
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

/** Props of `NewLibraryChannels`. */
interface NewLibraryChannelsProps {
  /** The ids of the ticked channels. */
  channelIds: ReadonlySet<string>;
  onChange: (channelIds: ReadonlySet<string>) => void;
}

/** The channels whose files go to the new library too, in one list; nothing while there are no channels. */
function NewLibraryChannels({ channelIds, onChange }: NewLibraryChannelsProps) {
  const channels = useChannelOverviews().map(({ channel }) => channel);
  return (
    channels.length > 0 && (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <span className="text-muted-foreground">Channels</span>
        <SettingNote>Ticked channels are sent to this library too.</SettingNote>
        <ChannelTickList channels={channels} tickedIds={channelIds} onChange={onChange} />
      </div>
    )
  );
}
