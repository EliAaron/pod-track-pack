import { ipcRenderer } from "electron";
import {
  EPISODES_CHANNELS,
  type ChannelEpisodesPage,
  type EpisodesApi,
  type WhatsNewStatus,
} from "@shared/episodes/episodes-ipc";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { FollowedStatusChannel } from "./followed-status-channel";
import { subscribeToMainProcessEvents } from "./main-process-events";

const whatsNewChannel = new FollowedStatusChannel<WhatsNewStatus>({
  requestStatus: EPISODES_CHANNELS.requestWhatsNew,
  statusChanged: EPISODES_CHANNELS.whatsNewChanged,
});

/** Renderer side of the episodes feature: forwards calls to the main process over IPC. */
export const episodesApi: EpisodesApi = {
  subscribeToWhatsNew: (listener) => whatsNewChannel.subscribe(listener),
  subscribeToListChanges: (listener) =>
    subscribeToMainProcessEvents<void>(EPISODES_CHANNELS.listsChanged, () => listener()),
  checkNow: () => ipcRenderer.invoke(EPISODES_CHANNELS.checkNow) as Promise<void>,
  checkChannel: (channelId) =>
    ipcRenderer.invoke(EPISODES_CHANNELS.checkChannel, channelId) as Promise<void>,
  getChannelEpisodes: (query) =>
    ipcRenderer.invoke(EPISODES_CHANNELS.getChannelEpisodes, query) as Promise<ChannelEpisodesPage>,
  getSourceEpisodes: (sourceId, limit) =>
    ipcRenderer.invoke(EPISODES_CHANNELS.getSourceEpisodes, sourceId, limit) as Promise<
      ListedEpisode[]
    >,
  loadOlderEpisodes: (channelId) =>
    ipcRenderer.invoke(EPISODES_CHANNELS.loadOlderEpisodes, channelId) as Promise<void>,
  downloadEpisodes: (episodes) =>
    ipcRenderer.invoke(EPISODES_CHANNELS.downloadEpisodes, episodes) as Promise<void>,
  hideEpisodes: (episodes) =>
    ipcRenderer.invoke(EPISODES_CHANNELS.hideEpisodes, episodes) as Promise<void>,
  unhideEpisodes: (episodes) =>
    ipcRenderer.invoke(EPISODES_CHANNELS.unhideEpisodes, episodes) as Promise<void>,
};
