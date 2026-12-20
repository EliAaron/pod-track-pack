import { ipcMain } from "electron";
import { SINGLE_LINK_CHANNELS } from "@shared/single-link/single-link-ipc";
import { requireNonEmptyString } from "../ipc/ipc-argument-validation";
import { toOutcome } from "../ipc/outcome";
import type { SingleLink } from "./single-link";

/** Registers the main-process handlers for the single link feature. */
export function registerSingleLinkIpcHandlers(singleLink: SingleLink): void {
  ipcMain.handle(SINGLE_LINK_CHANNELS.describeLink, (_event, link: unknown) =>
    toOutcome(() => singleLink.describe(requireNonEmptyString(link, "link"))),
  );
  ipcMain.handle(SINGLE_LINK_CHANNELS.downloadSound, (_event, link: unknown, albumName: unknown) =>
    toOutcome(() =>
      singleLink.downloadSound(
        requireNonEmptyString(link, "link"),
        requireNonEmptyString(albumName, "albumName"),
      ),
    ),
  );
  ipcMain.handle(
    SINGLE_LINK_CHANNELS.downloadVideo,
    (_event, link: unknown, videoQualityId: unknown) =>
      toOutcome(() =>
        singleLink.downloadVideo(
          requireNonEmptyString(link, "link"),
          requireNonEmptyString(videoQualityId, "videoQualityId"),
        ),
      ),
  );
}
