import { Plus, Podcast } from "lucide-react";
import { useChannelOverviews, useHaveChannelsArrived } from "@/channels/channels-status";
import { openChannelPage } from "@/channels/open-channel";
import { EmptyNote } from "@/components/empty-note";
import { ScreenPage } from "@/components/screen-page";
import { Button } from "@/components/ui/button";
import { ChannelCard } from "./channel-card";

/** Props of `ChannelList`. */
interface ChannelListProps {
  /** Starts a new channel (the channel editor opens). */
  onAddChannel: () => void;
}

/** The list of channels, each as a card; a click on one shows its page. */
export function ChannelList({ onAddChannel }: ChannelListProps) {
  const overviews = useChannelOverviews();
  const haveArrived = useHaveChannelsArrived();
  const addButton = (
    <Button variant="secondary" size="sm" onClick={onAddChannel}>
      <Plus />
      Add channel
    </Button>
  );

  return (
    <ScreenPage title="Channels" actions={addButton} contentClassName="overflow-y-auto pr-1">
      {haveArrived && overviews.length === 0 && (
        <EmptyNote icon={Podcast} title="No channels yet">
          A channel is your own named group of sources, e.g. News or Health. Its episodes are tagged
          as one album in the MP3 library.
          {addButton}
        </EmptyNote>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-3">
        {overviews.map((overview) => (
          <ChannelCard
            key={overview.channel.id}
            overview={overview}
            onOpen={() => openChannelPage(overview.channel.id)}
          />
        ))}
      </div>
    </ScreenPage>
  );
}
