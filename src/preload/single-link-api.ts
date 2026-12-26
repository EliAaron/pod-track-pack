import { ipcRenderer } from "electron";
import type { Outcome } from "@shared/ipc/outcome";
import type { LinkTarget } from "@shared/single-link/link-target";
import { SINGLE_LINK_CHANNELS, type SingleLinkApi } from "@shared/single-link/single-link-ipc";

/** Renderer side of the single link feature: forwards calls to the main process over IPC. */
export const singleLinkApi: SingleLinkApi = {
  describeLink: (link) =>
    ipcRenderer.invoke(SINGLE_LINK_CHANNELS.describeLink, link) as Promise<Outcome<LinkTarget>>,
  downloadSound: (link, albumName, chosenLibraryIds) =>
    ipcRenderer.invoke(
      SINGLE_LINK_CHANNELS.downloadSound,
      link,
      albumName,
      chosenLibraryIds,
    ) as Promise<Outcome<void>>,
  downloadMp3File: (link, tags) =>
    ipcRenderer.invoke(SINGLE_LINK_CHANNELS.downloadMp3File, link, tags) as Promise<Outcome<void>>,
  downloadOriginalAudio: (link, audioFormatId) =>
    ipcRenderer.invoke(SINGLE_LINK_CHANNELS.downloadOriginalAudio, link, audioFormatId) as Promise<
      Outcome<void>
    >,
  downloadVideo: (link, videoQualityId) =>
    ipcRenderer.invoke(SINGLE_LINK_CHANNELS.downloadVideo, link, videoQualityId) as Promise<
      Outcome<void>
    >,
  downloadFile: (link) =>
    ipcRenderer.invoke(SINGLE_LINK_CHANNELS.downloadFile, link) as Promise<Outcome<void>>,
};
