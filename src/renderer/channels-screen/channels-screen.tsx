import { useRef, useState } from "react";
import type { Channel } from "@shared/channels/channel";
import type { ChannelOverview } from "@shared/channels/channels-ipc";
import { useChannelOverview } from "@/channels/channels-status";
import { useOpenChannelId } from "@/channels/open-channel";
import { useElementSizeFromFirstPicture } from "@/hooks/use-element-size";
import { ChannelEditorDialog } from "./channel-editor-dialog";
import { createNewChannel } from "./channel-drafts";
import { ChannelList } from "./channel-list";
import { ChannelPage } from "./channel-page";
import { ChannelSideList } from "./channel-side-list";

/**
 * The narrowest screen (in pixels) with room for the channels' names beside a channel's page; a narrower
 * one shows their pictures alone.
 */
const NARROWEST_SCREEN_WITH_CHANNEL_NAMES_PIXELS = 1000;

/** One opening of the channel editor. */
interface EditorSession {
  /** Counts the openings, so each starts afresh from its channel. */
  sessionNumber: number;
  channel: Channel;
  isNew: boolean;
  /** False once it was closed (it stays until the next opening, so it can fade out). */
  isOpen: boolean;
}

/** The channel editor's latest opening, and ways to open and close it. */
interface ChannelEditorControl {
  /** Null until it is first opened. */
  session: EditorSession | null;
  open: (channel: Channel, isNew: boolean) => void;
  close: () => void;
}

/** Keeps the channel editor's openings: each new one starts afresh from its channel. */
function useChannelEditor(): ChannelEditorControl {
  const [session, setSession] = useState<EditorSession | null>(null);
  return {
    session,
    open: (channel, isNew) =>
      setSession((current) => ({
        sessionNumber: (current?.sessionNumber ?? 0) + 1,
        channel,
        isNew,
        isOpen: true,
      })),
    close: () => setSession((current) => current && { ...current, isOpen: false }),
  };
}

/**
 * The Channels screen: all the channels as cards, or the page of the channel chosen from them with the
 * channels down its side, to go from one to another (pictures alone in a narrow window). The channel
 * editor opens over either, for a new channel or for the shown one.
 */
export function ChannelsScreen() {
  const openOverview = useChannelOverview(useOpenChannelId());
  const editor = useChannelEditor();
  const screenRef = useRef<HTMLDivElement>(null);
  const { width: screenWidthPixels } = useElementSizeFromFirstPicture(screenRef);
  const addChannel = () => editor.open(createNewChannel(), true);

  return (
    <div ref={screenRef} className="h-full">
      {/* A channel that was removed has no page: the list shows instead */}
      {openOverview ? (
        <OpenChannelView
          overview={openOverview}
          showsNames={screenWidthPixels >= NARROWEST_SCREEN_WITH_CHANNEL_NAMES_PIXELS}
          onAddChannel={addChannel}
          onEdit={() => editor.open(openOverview.channel, false)}
        />
      ) : (
        <div className="h-full animate-in duration-standard fade-in">
          <ChannelList onAddChannel={addChannel} />
        </div>
      )}
      {editor.session && (
        <ChannelEditorDialog
          key={editor.session.sessionNumber}
          channel={editor.session.channel}
          isNew={editor.session.isNew}
          isOpen={editor.session.isOpen}
          onClose={editor.close}
        />
      )}
    </div>
  );
}

/** Props of `OpenChannelView`. */
interface OpenChannelViewProps {
  overview: ChannelOverview;
  /** False shows the side list's pictures alone. */
  showsNames: boolean;
  onAddChannel: () => void;
  /** Opens the channel editor for the shown channel. */
  onEdit: () => void;
}

/** A channel's page with the channels down its side; the page fades in afresh as another is chosen. */
function OpenChannelView({ overview, showsNames, onAddChannel, onEdit }: OpenChannelViewProps) {
  return (
    <div className="flex h-full min-h-0 animate-in duration-standard fade-in">
      <ChannelSideList
        openChannelId={overview.channel.id}
        showsNames={showsNames}
        onAddChannel={onAddChannel}
      />
      {/* A new key per channel makes its page fade in afresh when switching */}
      <div
        key={overview.channel.id}
        className="min-w-0 flex-1 animate-in duration-standard fade-in"
      >
        <ChannelPage overview={overview} onEdit={onEdit} />
      </div>
    </div>
  );
}
