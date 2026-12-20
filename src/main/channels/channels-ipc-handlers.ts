import { ipcMain } from "electron";
import { channelSchema } from "@shared/channels/channel";
import { CHANNELS_CHANNELS, type ChannelsStatus } from "@shared/channels/channels-ipc";
import { requireNonEmptyString } from "../ipc/ipc-argument-validation";
import { toOutcome } from "../ipc/outcome";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { DerivedStatus } from "../status/derived-status";
import type { ChannelEditor } from "./channel-editor";
import type { SourcePreviews } from "./source-previews";

/** What answers the channels feature's requests. */
interface ChannelsIpcDependencies {
  channelsStatus: DerivedStatus<ChannelsStatus>;
  channelEditor: ChannelEditor;
  sourcePreviews: SourcePreviews;
}

/** Registers the main-process handlers for the channels feature. */
export function registerChannelsIpcHandlers({
  channelsStatus,
  channelEditor,
  sourcePreviews,
}: ChannelsIpcDependencies): void {
  registerStatusFollowers(channelsStatus, CHANNELS_CHANNELS);
  ipcMain.handle(CHANNELS_CHANNELS.saveChannel, (_event, channel: unknown) =>
    channelEditor.saveChannel(channelSchema.parse(channel)),
  );
  ipcMain.handle(CHANNELS_CHANNELS.removeChannel, (_event, channelId: unknown) =>
    channelEditor.removeChannel(requireNonEmptyString(channelId, "channelId")),
  );
  ipcMain.handle(CHANNELS_CHANNELS.previewSource, (_event, link: unknown) =>
    toOutcome(() => sourcePreviews.preview(requireNonEmptyString(link, "link"))),
  );
}
