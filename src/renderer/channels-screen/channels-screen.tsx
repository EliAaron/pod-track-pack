import { useState } from "react";
import type { Channel } from "@shared/channels/channel";
import { useChannelOverview } from "@/channels/channels-status";
import { useOpenChannelId } from "@/channels/open-channel";
import { ChannelEditorDialog } from "./channel-editor-dialog";
import { createNewChannel } from "./channel-drafts";
import { ChannelList } from "./channel-list";
import { ChannelPage } from "./channel-page";

/** One opening of the channel editor. */
interface EditorSession {
  /** Counts the openings, so each starts afresh from its channel. */
  sessionNumber: number;
  channel: Channel;
  isNew: boolean;
  /** False once it was closed (it stays until the next opening, so it can fade out). */
  isOpen: boolean;
}

/**
 * The Channels screen: the list of channels, or the page of the channel chosen from it; the channel
 * editor opens over either, for a new channel or for the shown one.
 */
export function ChannelsScreen() {
  const openOverview = useChannelOverview(useOpenChannelId());
  const [editorSession, setEditorSession] = useState<EditorSession | null>(null);

  const openEditor = (channel: Channel, isNew: boolean) =>
    setEditorSession((current) => ({
      sessionNumber: (current?.sessionNumber ?? 0) + 1,
      channel,
      isNew,
      isOpen: true,
    }));
  const closeEditor = () => setEditorSession((current) => current && { ...current, isOpen: false });

  return (
    <>
      {/* A channel that was removed has no page: the list shows instead */}
      {openOverview ? (
        <div key={openOverview.channel.id} className="h-full animate-in duration-standard fade-in">
          <ChannelPage
            overview={openOverview}
            onEdit={() => openEditor(openOverview.channel, false)}
          />
        </div>
      ) : (
        <div className="h-full animate-in duration-standard fade-in">
          <ChannelList onAddChannel={() => openEditor(createNewChannel(), true)} />
        </div>
      )}
      {editorSession && (
        <ChannelEditorDialog
          key={editorSession.sessionNumber}
          channel={editorSession.channel}
          isNew={editorSession.isNew}
          isOpen={editorSession.isOpen}
          onClose={closeEditor}
        />
      )}
    </>
  );
}
