import { useState } from "react";
import { ListChecks } from "lucide-react";
import { isolateDirection } from "@shared/text/text-direction";
import { IconButton } from "@/components/icon-button";
import { WithTooltip } from "@/components/with-tooltip";
import { Mp3LibraryChannelsDialog } from "./mp3-library-channels-dialog";
import { useMp3LibraryChannels } from "./use-mp3-library-channels";

/**
 * The channels whose files go to the MP3 library: their names in a line, and a button to choose them in one
 * list (the same choice as each channel's Send to).
 */
export function Mp3LibraryChannelsSetting() {
  const [isChoosing, setIsChoosing] = useState(false);
  const { channels, chosenIds } = useMp3LibraryChannels();
  const names = channels
    .filter(({ id }) => chosenIds.has(id))
    .map(({ name }) => isolateDirection(name))
    .join(", ");
  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted-foreground">Channels</span>
      <div className="flex items-center gap-1">
        <WithTooltip text={names} isShownOnlyWhenCutOff>
          <span
            key={names}
            className="min-w-0 flex-1 animate-in truncate duration-standard fade-in"
          >
            {names === "" ? "None" : names}
          </span>
        </WithTooltip>
        <IconButton
          label="Choose channels"
          isDisabled={channels.length === 0}
          onClick={() => setIsChoosing(true)}
        >
          <ListChecks />
        </IconButton>
      </div>
      <Mp3LibraryChannelsDialog isOpen={isChoosing} onClose={() => setIsChoosing(false)} />
    </div>
  );
}
