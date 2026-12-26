import { setMp3LibrarySentAutomatically } from "@/platform/mp3-library";
import { useMp3LibraryStatus } from "./mp3-library-status";

/** The MP3 library's `Send automatically`: whether it is on, and a way to switch it. */
interface SendAutomatically {
  isOn: boolean;
  /** Switches it for every file to send to the library, and for the later ones. */
  switchOn: (isOn: boolean) => void;
}

/** Returns the MP3 library's `Send automatically`, kept up to date, with a way to switch it. */
export function useSendAutomatically(): SendAutomatically {
  const libraryId = useMp3LibraryStatus((status) => status.id);
  const isOn = useMp3LibraryStatus((status) => status.sendWhenReady.isMarkedByDefault);
  return {
    isOn,
    switchOn: (isNowOn) => {
      setMp3LibrarySentAutomatically(libraryId, isNowOn).catch((error: unknown) =>
        console.error("Could not switch Send automatically.", error),
      );
    },
  };
}
