import { ipcMain } from "electron";
import { z } from "zod";
import { EPISODES_CHANNELS, type WhatsNewStatus } from "@shared/episodes/episodes-ipc";
import { debounce } from "@shared/timing/debounce";
import type { ChannelStore } from "../stores/channel-store";
import type { SourceChecker } from "../checking/source-checker";
import { requireNonEmptyString } from "../ipc/ipc-argument-validation";
import { sendToAllPages } from "../ipc/page-events";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { DerivedStatus } from "../status/derived-status";
import { EPISODE_MARK_FILTERS, readChannelEpisodesPage } from "./channel-episode-pages";
import type { EpisodeActions } from "./episode-actions";
import type { EpisodeCatalog } from "./episode-catalog";
import { requireEpisodeRefs } from "./episode-ref-validation";
import type { SourceListStore } from "../stores/source-list-store";

/** Wait after a change of the lists before the pages are told, so a burst of changes tells them once. */
const LISTS_CHANGED_DELAY_MILLISECONDS = 100;

/** The most episodes one request for a list returns. */
const LARGEST_LIST_REQUEST = 10_000;

const listLimitSchema = z.number().int().positive().max(LARGEST_LIST_REQUEST);

const channelEpisodesQuerySchema = z.object({
  channelId: z.string().min(1),
  markFilter: z.enum(EPISODE_MARK_FILTERS),
  limit: listLimitSchema,
});

/** What answers the episodes feature's requests. */
interface EpisodesIpcDependencies {
  whatsNewStatus: DerivedStatus<WhatsNewStatus>;
  channelStore: ChannelStore;
  episodeCatalog: EpisodeCatalog;
  sourceListStore: SourceListStore;
  sourceChecker: SourceChecker;
  episodeActions: EpisodeActions;
}

/** Registers the main-process handlers for the episodes feature. */
export function registerEpisodesIpcHandlers(dependencies: EpisodesIpcDependencies): void {
  const { whatsNewStatus, episodeCatalog, sourceChecker, episodeActions } = dependencies;
  registerStatusFollowers(whatsNewStatus, {
    requestStatus: EPISODES_CHANNELS.requestWhatsNew,
    statusChanged: EPISODES_CHANNELS.whatsNewChanged,
  });
  episodeCatalog.subscribe(
    debounce(
      () => sendToAllPages(EPISODES_CHANNELS.listsChanged),
      LISTS_CHANGED_DELAY_MILLISECONDS,
    ),
  );
  ipcMain.handle(EPISODES_CHANNELS.checkNow, () => sourceChecker.checkAll());
  ipcMain.handle(EPISODES_CHANNELS.checkChannel, (_event, channelId: unknown) =>
    sourceChecker.checkChannel(requireNonEmptyString(channelId, "channelId")),
  );
  ipcMain.handle(EPISODES_CHANNELS.loadOlderEpisodes, (_event, channelId: unknown) =>
    sourceChecker.loadOlder(requireNonEmptyString(channelId, "channelId")),
  );
  ipcMain.handle(EPISODES_CHANNELS.downloadEpisodes, (_event, refs: unknown) =>
    episodeActions.download(requireEpisodeRefs(refs)),
  );
  ipcMain.handle(EPISODES_CHANNELS.hideEpisodes, (_event, refs: unknown) =>
    episodeActions.hide(requireEpisodeRefs(refs)),
  );
  ipcMain.handle(EPISODES_CHANNELS.unhideEpisodes, (_event, refs: unknown) =>
    episodeActions.unhide(requireEpisodeRefs(refs)),
  );
  registerListRequestHandlers(dependencies);
}

/** Registers the handlers that read lists of episodes for the pages. */
function registerListRequestHandlers(dependencies: EpisodesIpcDependencies): void {
  ipcMain.handle(EPISODES_CHANNELS.getChannelEpisodes, (_event, query: unknown) =>
    readChannelEpisodesPage(channelEpisodesQuerySchema.parse(query), dependencies),
  );
  ipcMain.handle(EPISODES_CHANNELS.getSourceEpisodes, (_event, sourceId: unknown, limit: unknown) =>
    (
      dependencies.sourceListStore.getList(requireNonEmptyString(sourceId, "sourceId"))?.episodes ??
      []
    ).slice(0, listLimitSchema.parse(limit)),
  );
}
