import type { AutomaticCopying } from "@shared/mp3-library/mp3-library";
import { setMp3LibraryAutomaticCopying } from "@/platform/mp3-library";
import { useMp3LibraryId } from "./mp3-library-id";
import { useMp3LibraryStatus } from "./mp3-library-status";

/** The MP3 library's `Copy automatically`, and a way to change it. */
interface ChangeableAutomaticCopying {
  automaticCopying: AutomaticCopying;
  changeAutomaticCopying: (automaticCopying: AutomaticCopying) => void;
}

/** Returns the MP3 library's `Copy automatically`, kept up to date, with a way to change it. */
export function useAutomaticCopying(): ChangeableAutomaticCopying {
  const libraryId = useMp3LibraryId();
  const automaticCopying = useMp3LibraryStatus((status) => status.automaticCopying);
  return {
    automaticCopying,
    changeAutomaticCopying: (changed) => {
      setMp3LibraryAutomaticCopying(libraryId, changed).catch((error: unknown) =>
        console.error("Could not change Copy automatically.", error),
      );
    },
  };
}
