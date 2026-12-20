import {
  rememberedEpisodeSchema,
  type RememberedEpisode,
} from "@shared/episodes/remembered-episode";
import { Listeners } from "../events/listeners";
import { JsonListFile } from "../storage/json-list-file";

/**
 * The episodes the user downloaded or hid, kept for good: in memory by their keys, saved to their JSON
 * file on every change, and announced to whoever listens.
 */
export class RememberedEpisodeStore {
  private readonly file: JsonListFile<RememberedEpisode>;
  private readonly episodesByKey: Map<string, RememberedEpisode>;
  private readonly changeListeners = new Listeners();

  constructor(filePath: string) {
    this.file = new JsonListFile(filePath, "Remembered episodes", rememberedEpisodeSchema);
    this.episodesByKey = new Map(this.file.load().map((episode) => [episode.key, episode]));
  }

  /** Calls the listener after every change of the remembered episodes. */
  readonly subscribe = this.changeListeners.subscribe;

  getAll(): readonly RememberedEpisode[] {
    return [...this.episodesByKey.values()];
  }

  /** Remembers episodes, replacing what was remembered of the same ones (e.g. hidden, now downloaded). */
  remember(episodes: readonly RememberedEpisode[]): void {
    for (const episode of episodes) {
      this.episodesByKey.set(episode.key, episode);
    }
    this.saveAndAnnounce();
  }

  /** Forgets the hidden episodes with the given keys; a downloaded one stays remembered. */
  unhide(episodeKeys: readonly string[]): void {
    for (const episodeKey of episodeKeys) {
      if (this.episodesByKey.get(episodeKey)?.state === "hidden") {
        this.episodesByKey.delete(episodeKey);
      }
    }
    this.saveAndAnnounce();
  }

  private saveAndAnnounce(): void {
    this.file.save(this.getAll());
    this.changeListeners.notify();
  }
}
