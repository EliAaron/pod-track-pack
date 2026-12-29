import { isolateDirection } from "@shared/text/text-direction";
import { ConfirmButton } from "@/components/confirm-button";
import { SettingFailure } from "@/components/setting-failure";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePlainRequest } from "@/hooks/use-plain-request";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { MP3_LIBRARY_KIND_LOOKS } from "@/mp3-library/mp3-library-kind-looks";
import { useDestinationMp3LibraryIds, useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { removeMp3Library } from "@/platform/mp3-library";
import { LibrarySharing } from "./library-sharing";
import { Mp3LibraryChannelsSetting } from "./mp3-library-channels-setting";
import { Mp3LibraryNameSetting } from "./mp3-library-name-setting";
import { Mp3LibraryPlaceSetting } from "./mp3-library-place-setting";

/** Props of `Mp3LibrarySettingsDialog`. */
interface Mp3LibrarySettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * The settings of an MP3 library, in a dialog: its name and place, the channels whose files go to it where
 * there is a choice, its sharing where it can be shared, and a button that removes it. Each change applies
 * at once. The last library that files can be sent to has no such button.
 */
export function Mp3LibrarySettingsDialog({ isOpen, onClose }: Mp3LibrarySettingsDialogProps) {
  const name = useMp3LibraryStatus((status) => status.name);
  const kindId = useMp3LibraryStatus((status) => status.kindId);
  const isReadOnly = useMp3LibraryStatus((status) => status.abilities.isReadOnly);
  const isSharingOffered = useMp3LibraryStatus(
    ({ presence, abilities }) => presence === "connected" && abilities.canBeShared,
  );
  const isOneOfSeveral = useDestinationMp3LibraryIds().length > 1;
  return (
    <Dialog open={isOpen} onOpenChange={(isNowOpen) => !isNowOpen && onClose()}>
      <DialogContent className="flex max-h-[calc(100vh-3rem)] flex-col gap-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{`${isolateDirection(name)} settings`}</DialogTitle>
          <DialogDescription>{MP3_LIBRARY_KIND_LOOKS[kindId].description}</DialogDescription>
        </DialogHeader>
        <Mp3LibraryNameSetting />
        <Mp3LibraryPlaceSetting />
        {!isReadOnly && isOneOfSeveral && <Mp3LibraryChannelsSetting />}
        {isSharingOffered && <SharingSetting />}
        <DialogFooter className="sm:items-center sm:justify-between">
          {isReadOnly || isOneOfSeveral ? <RemoveMp3LibraryButton /> : <span />}
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Whether the library is shared with others by a link, with the buttons that change that. */
function SharingSetting() {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted-foreground">Sharing</span>
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
        <LibrarySharing />
      </div>
    </div>
  );
}

/**
 * Makes the app forget the MP3 library, after a second click; its files stay where they are. The dialog goes
 * with the library's page.
 */
function RemoveMp3LibraryButton() {
  const libraryId = useMp3LibraryId();
  const isShared = useMp3LibraryStatus((status) => status.sharedLink !== null);
  const { follow, failureReason } = usePlainRequest("The library couldn't be removed.");
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ConfirmButton
        label={`Remove library. Its files are kept${isShared ? " and stay shared" : ""}.`}
        confirmationText="Click again to confirm"
        onConfirm={() => follow(removeMp3Library(libraryId))}
        className="shrink-0 px-2.5"
      >
        Remove library
      </ConfirmButton>
      <SettingFailure reason={failureReason} />
    </div>
  );
}
