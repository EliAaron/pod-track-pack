import { useState } from "react";
import { Send } from "lucide-react";
import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { isolateDirection } from "@shared/text/text-direction";
import { Button } from "@/components/ui/button";
import { formatSize } from "@/format/formats";
import { sendFilesToMp3Library } from "@/platform/mp3-library";
import { canSendToMp3Library } from "./can-send-to-mp3-library";
import { useMp3Libraries } from "./mp3-library-status";
import { NotEnoughRoomDialog } from "./not-enough-room-dialog";

/**
 * The button that sends the waiting files to every connected MP3 library now, after a warning when some
 * take more than their library's free space. It can be pressed while there is a library to send to.
 */
export function SendToAllMp3LibrariesButton() {
  const [isAskingAboutRoom, setIsAskingAboutRoom] = useState(false);
  const readyLibraries = useMp3Libraries().filter(
    (library) => library.waitingFiles.count > 0 && canSendToMp3Library(library),
  );
  const shortages = readyLibraries.filter(isRoomMissing).map(describeShortage);

  const send = () => {
    // How each sending goes and how it ends show in its library's status
    for (const { id } of readyLibraries) {
      sendFilesToMp3Library(id, null).catch((error: unknown) =>
        console.error("Could not send to an MP3 library.", error),
      );
    }
  };

  return (
    <>
      <Button
        variant="secondary"
        size="xs"
        disabled={readyLibraries.length === 0}
        onClick={() => (shortages.length > 0 ? setIsAskingAboutRoom(true) : send())}
      >
        <Send />
        Send to all
      </Button>
      <NotEnoughRoomDialog
        isOpen={isAskingAboutRoom}
        filling="send"
        shortage={shortages.join(" ")}
        onClose={() => setIsAskingAboutRoom(false)}
        onConfirm={send}
      />
    </>
  );
}

/** Returns true when a library's waiting files take more than its free space (as far as that is known). */
function isRoomMissing({ waitingFiles, freeBytes }: Mp3LibraryStatus): boolean {
  return freeBytes !== null && waitingFiles.sizeBytes > freeBytes;
}

/** Writes how much a library's waiting files take and how much room it has. */
function describeShortage({ name, waitingFiles, freeBytes }: Mp3LibraryStatus): string {
  return `${isolateDirection(name)}: the files take ${formatSize(waitingFiles.sizeBytes)}, and ${formatSize(freeBytes ?? 0)} is free.`;
}
