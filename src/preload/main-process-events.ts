import { ipcRenderer } from "electron";
import type { Unsubscribe } from "@shared/ipc/subscription";

type ChannelListener = (value: unknown) => void;

/**
 * The page's listeners, by channel. Each channel has one IPC listener that passes every value on to them,
 * so any number of subscribers (e.g. one per settings section) stays within Electron's listener limit.
 */
const listenersByChannel = new Map<string, Set<ChannelListener>>();

/**
 * Calls the listener for every value the main process sends on a channel from now on.
 * For events (like commands); state that a late page must still receive uses `LatestValueChannel`.
 */
export function subscribeToMainProcessEvents<TValue>(
  channel: string,
  listener: (value: TValue) => void,
): Unsubscribe {
  // Cast: the main process sends only this channel's value type on it
  const channelListener = listener as ChannelListener;
  const channelListeners = getOrCreateChannelListeners(channel);
  channelListeners.add(channelListener);
  return () => {
    channelListeners.delete(channelListener);
  };
}

/** Returns the listeners of a channel, starting to listen to the channel on first use. */
function getOrCreateChannelListeners(channel: string): Set<ChannelListener> {
  const existingListeners = listenersByChannel.get(channel);
  if (existingListeners) {
    return existingListeners;
  }
  const channelListeners = new Set<ChannelListener>();
  listenersByChannel.set(channel, channelListeners);
  ipcRenderer.on(channel, (_event, value: unknown) => {
    for (const listener of channelListeners) {
      listener(value);
    }
  });
  return channelListeners;
}
