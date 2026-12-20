import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import type { BackupSummary } from "@shared/backup/backup-ipc";
import { channelSchema, type Channel } from "@shared/channels/channel";
import {
  rememberedEpisodeSchema,
  type RememberedEpisode,
} from "@shared/episodes/remembered-episode";
import { listOfValid } from "@shared/settings/setting-schemas";
import type { ChannelStore } from "../stores/channel-store";
import type { SourceChecker } from "../checking/source-checker";
import type { RememberedEpisodeStore } from "../stores/remembered-episode-store";
import type { SourceListStore } from "../stores/source-list-store";
import { PlainFailure } from "../failures/plain-failure";

/** What marks a file as one of the app's backups (not the app's name, which may change). */
const BACKUP_FILE_KIND = "podcast-channels-backup";

/** The layout version of the backup file; a change in a channel's fields is absorbed by its schema. */
const BACKUP_FORMAT_VERSION = 1;

/** What a backup file holds. */
interface BackupContent {
  channels: Channel[];
  rememberedEpisodes: RememberedEpisode[];
}

/** A backup file's layout: a channel or an episode that can't be read is left out. */
const backupFileSchema = z.object({
  kind: z.literal(BACKUP_FILE_KIND),
  formatVersion: z.number().int().positive(),
  channels: listOfValid(channelSchema),
  rememberedEpisodes: listOfValid(rememberedEpisodeSchema),
});

/** What the backup reads and writes. */
interface BackupDependencies {
  channelStore: ChannelStore;
  rememberedEpisodeStore: RememberedEpisodeStore;
  sourceListStore: SourceListStore;
  sourceChecker: SourceChecker;
}

/**
 * Saves what the user set up and what the app remembers (the channels with their sources and filters,
 * and the episodes downloaded or hidden) to one file, and brings such a file back.
 */
export class Backup {
  constructor(private readonly dependencies: BackupDependencies) {}

  /** Writes the backup to a file (replacing it). Fails with a plain reason when it can't be written. */
  async saveTo(filePath: string): Promise<BackupSummary> {
    const content: BackupContent = {
      channels: [...this.dependencies.channelStore.getChannels()],
      rememberedEpisodes: [...this.dependencies.rememberedEpisodeStore.getAll()],
    };
    const fileContent = {
      kind: BACKUP_FILE_KIND,
      formatVersion: BACKUP_FORMAT_VERSION,
      savedAt: new Date().toISOString(),
      ...content,
    };
    try {
      await writeFile(filePath, JSON.stringify(fileContent, null, 2), "utf-8");
    } catch (error) {
      throw new PlainFailure("The backup file couldn't be written there.", { cause: error });
    }
    return summarize(content);
  }

  /**
   * Brings a backup file back: its channels replace the current ones, and the episodes it remembers are
   * added to those remembered (what is remembered already stays as it is). The sources are then asked for
   * their episodes. Fails with a plain reason when the file is not a backup that can be read.
   */
  async restoreFrom(filePath: string): Promise<BackupSummary> {
    const content = await readBackupFile(filePath);
    const { channelStore, rememberedEpisodeStore, sourceListStore, sourceChecker } =
      this.dependencies;
    channelStore.replaceAll(content.channels);
    const rememberedKeys = new Set(rememberedEpisodeStore.getAll().map((episode) => episode.key));
    rememberedEpisodeStore.remember(
      content.rememberedEpisodes.filter((episode) => !rememberedKeys.has(episode.key)),
    );
    sourceListStore.removeListsExcept(
      new Set(content.channels.flatMap((channel) => channel.sources.map((source) => source.id))),
    );
    void sourceChecker.checkAll();
    return summarize(content);
  }
}

/** Reads a backup file. Fails with a plain reason when it is not a backup this version can read. */
async function readBackupFile(filePath: string): Promise<BackupContent> {
  const fileContent = await readJsonFile(filePath);
  const result = backupFileSchema.safeParse(fileContent);
  if (!result.success) {
    throw new PlainFailure("This file is not a backup of the app.");
  }
  if (result.data.formatVersion > BACKUP_FORMAT_VERSION) {
    throw new PlainFailure("This backup was saved by a newer version of the app.");
  }
  return result.data;
}

async function readJsonFile(filePath: string): Promise<unknown> {
  let fileText: string;
  try {
    fileText = await readFile(filePath, "utf-8");
  } catch (error) {
    throw new PlainFailure("The backup file couldn't be read.", { cause: error });
  }
  try {
    return JSON.parse(fileText) as unknown;
  } catch (error) {
    throw new PlainFailure("This file is not a backup of the app.", { cause: error });
  }
}

function summarize(content: BackupContent): BackupSummary {
  return {
    channelCount: content.channels.length,
    rememberedEpisodeCount: content.rememberedEpisodes.length,
  };
}
