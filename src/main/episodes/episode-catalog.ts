import { downloadSettingsSection, getSoundQuality } from "@shared/downloads/download-settings";
import type { EpisodeRef } from "@shared/episodes/channel-episode";
import {
  buildChannelEpisodeRows,
  type ChannelEpisodeRow,
} from "@shared/episodes/channel-episode-list";
import type { SourceEpisode } from "@shared/episodes/episode";
import type { ChannelStore } from "../stores/channel-store";
import { Listeners } from "../events/listeners";
import type { SettingsStore } from "../settings/settings-store";
import type { RememberedEpisodeStore } from "../stores/remembered-episode-store";
import type { SourceListStore } from "../stores/source-list-store";

/** How long a channel's built list is used before it is built again (its marks change as time passes). */
const ROWS_LIFETIME_MILLISECONDS = 5 * 60 * 1000;

/** What the catalog reads. */
interface EpisodeCatalogDependencies {
  channelStore: ChannelStore;
  sourceListStore: SourceListStore;
  rememberedEpisodeStore: RememberedEpisodeStore;
  settingsStore: SettingsStore;
}

/** A channel's built list, and when it was built. */
interface BuiltRows {
  rows: ChannelEpisodeRow[];
  builtAtMilliseconds: number;
}

/**
 * Every channel's list of episodes as the pages show it (see `buildChannelEpisodeRows`): built when first
 * asked for, kept until something it is made of changes (the channel, a source's list, the remembered
 * episodes, the sound quality), and announced to whoever listens.
 */
export class EpisodeCatalog {
  private readonly builtRowsByChannelId = new Map<string, BuiltRows>();
  private readonly changeListeners = new Listeners();

  constructor(private readonly dependencies: EpisodeCatalogDependencies) {
    const forgetRows = () => this.forgetRows();
    dependencies.channelStore.subscribe(forgetRows);
    dependencies.sourceListStore.subscribe(forgetRows);
    dependencies.rememberedEpisodeStore.subscribe(forgetRows);
    dependencies.settingsStore.onSectionSaved(downloadSettingsSection.name, forgetRows);
  }

  /** Calls the listener whenever the lists may have changed. */
  readonly subscribe = this.changeListeners.subscribe;

  /** Returns a channel's episodes, newest first; none for a channel that doesn't exist. */
  getRows(channelId: string): readonly ChannelEpisodeRow[] {
    const built = this.builtRowsByChannelId.get(channelId);
    if (built && Date.now() - built.builtAtMilliseconds < ROWS_LIFETIME_MILLISECONDS) {
      return built.rows;
    }
    const rows = this.buildRows(channelId);
    this.builtRowsByChannelId.set(channelId, { rows, builtAtMilliseconds: Date.now() });
    return rows;
  }

  /** Finds the episode a request names; undefined when it is no longer on its channel's list. */
  findRow(ref: EpisodeRef): ChannelEpisodeRow | undefined {
    return this.getRows(ref.channelId).find((row) => row.episode.key === ref.episodeKey);
  }

  private forgetRows(): void {
    this.builtRowsByChannelId.clear();
    this.changeListeners.notify();
  }

  private buildRows(channelId: string): ChannelEpisodeRow[] {
    const { channelStore, sourceListStore, rememberedEpisodeStore, settingsStore } =
      this.dependencies;
    const channel = channelStore.findChannel(channelId);
    if (!channel) {
      return [];
    }
    const episodesBySourceId = new Map<string, readonly SourceEpisode[]>(
      channel.sources.map((source) => [
        source.id,
        sourceListStore.getList(source.id)?.episodes ?? [],
      ]),
    );
    const { soundQualityId } = settingsStore.loadSection(downloadSettingsSection);
    return buildChannelEpisodeRows({
      channel,
      episodesBySourceId,
      rememberedEpisodes: rememberedEpisodeStore.getAll(),
      convertedSoundQuality: getSoundQuality(soundQualityId),
      now: new Date(),
    });
  }
}
