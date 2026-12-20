import { Headphones, Unplug } from "lucide-react";
import { EmptyNote } from "@/components/empty-note";
import { ScreenPage } from "@/components/screen-page";
import { ChoosePlayerFolderButton } from "@/player/choose-player-folder-button";
import { usePlayerStatus } from "@/player/player-status";
import { PlayerContentPage } from "./player-content-page";

/**
 * The Player screen: what is on the player by album, with ticks and a Delete button. While no folder was
 * chosen for the player, or the player isn't plugged in, a note says so and offers to choose the folder.
 */
export function PlayerScreen() {
  const isKnown = usePlayerStatus((status) => status.isKnown);
  const hasChosenFolder = usePlayerStatus((status) => status.chosenPathBelowDrive !== null);
  const isPluggedIn = usePlayerStatus((status) => status.folderPath !== null);

  if (isKnown && isPluggedIn) {
    return <PlayerContentPage />;
  }
  return (
    <ScreenPage title="Player">
      {isKnown && (hasChosenFolder ? <NotPluggedInNote /> : <NoFolderChosenNote />)}
    </ScreenPage>
  );
}

/** Shown until a folder was chosen for the player: what choosing does, and the button that does it. */
function NoFolderChosenNote() {
  return (
    <EmptyNote icon={Headphones} title="No player chosen yet">
      Plug the player in and choose the folder on it that holds your podcasts. From then on the app
      knows the player whenever it is plugged in.
      <ChoosePlayerFolderButton label="Choose the player's folder…" className="items-center" />
    </EmptyNote>
  );
}

/** Shown while the player isn't plugged in; its folder can be chosen again, should the app not find it. */
function NotPluggedInNote() {
  return (
    <EmptyNote icon={Unplug} title="The player isn't plugged in">
      Plug it in, and what is on it shows here within a few seconds. Plugged in and still not found?
      Then choose its folder again.
      <ChoosePlayerFolderButton label="Choose the player's folder…" className="items-center" />
    </EmptyNote>
  );
}
