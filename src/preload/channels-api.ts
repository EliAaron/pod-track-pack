import { ipcRenderer } from "electron";
import {
  CHANNELS_CHANNELS,
  type ChannelsApi,
  type ChannelsStatus,
  type SourcePreview,
} from "@shared/channels/channels-ipc";
import type { Outcome } from "@shared/ipc/outcome";
import { FollowedStatusChannel } from "./followed-status-channel";

const statusChannel = new FollowedStatusChannel<ChannelsStatus>(CHANNELS_CHANNELS);

/** Renderer side of the channels feature: forwards calls to the main process over IPC. */
export const channelsApi: ChannelsApi = {
  subscribeToStatus: (listener) => statusChannel.subscribe(listener),
  saveChannel: (channel) =>
    ipcRenderer.invoke(CHANNELS_CHANNELS.saveChannel, channel) as Promise<void>,
  removeChannel: (channelId) =>
    ipcRenderer.invoke(CHANNELS_CHANNELS.removeChannel, channelId) as Promise<void>,
  previewSource: (link) =>
    ipcRenderer.invoke(CHANNELS_CHANNELS.previewSource, link) as Promise<Outcome<SourcePreview>>,
};
