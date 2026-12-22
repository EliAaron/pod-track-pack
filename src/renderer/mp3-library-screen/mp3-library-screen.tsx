import { Headphones, Unplug } from "lucide-react";
import { EmptyNote } from "@/components/empty-note";
import { ScreenPage } from "@/components/screen-page";
import { ChooseMp3LibraryFolderButton } from "@/mp3-library/choose-mp3-library-folder-button";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { Mp3LibraryContentPage } from "./mp3-library-content-page";

/**
 * The MP3 library screen: what is in the MP3 library by album, with ticks and a Delete button. While no
 * folder was chosen for the MP3 library, or it isn't connected, a note says so and offers to choose the
 * folder.
 */
export function Mp3LibraryScreen() {
  const isKnown = useMp3LibraryStatus((status) => status.isKnown);
  const hasChosenFolder = useMp3LibraryStatus((status) => status.chosenPathBelowDrive !== null);
  const isConnected = useMp3LibraryStatus((status) => status.folderPath !== null);

  if (isKnown && isConnected) {
    return <Mp3LibraryContentPage />;
  }
  return (
    <ScreenPage title="MP3 library">
      {isKnown && (hasChosenFolder ? <NotConnectedNote /> : <NoFolderChosenNote />)}
    </ScreenPage>
  );
}

/** Shown until a folder was chosen for the MP3 library: what choosing does, and the button that does it. */
function NoFolderChosenNote() {
  return (
    <EmptyNote icon={Headphones} title="No MP3 library chosen yet">
      Choose the folder your MP3 files are sent to: on an MP3 player, a memory card, or the
      computer. From then on the app knows it whenever it is connected.
      <ChooseMp3LibraryFolderButton
        label="Choose the MP3 library's folder…"
        className="items-center"
      />
    </EmptyNote>
  );
}

/** Shown while the MP3 library isn't connected; its folder can be chosen again, should the app not find it. */
function NotConnectedNote() {
  return (
    <EmptyNote icon={Unplug} title="The MP3 library isn't connected">
      Connect it, and what is in it shows here within a few seconds. Connected and still not found?
      Then choose its folder again.
      <ChooseMp3LibraryFolderButton
        label="Choose the MP3 library's folder…"
        className="items-center"
      />
    </EmptyNote>
  );
}
