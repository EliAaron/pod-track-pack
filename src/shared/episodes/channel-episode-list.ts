import type { Channel, Source } from "@shared/channels/channel";
import type { SoundQuality } from "@shared/downloads/download-settings";
import type { ChannelEpisode } from "@shared/episodes/channel-episode";
import { createEpisodeKey, type SourceEpisode } from "@shared/episodes/episode";
import { passesLengthFilter, passesSourceFilters } from "@shared/episodes/episode-filters";
import { markEpisode } from "@shared/episodes/episode-marks";
import {
  pairAlikeEpisodes,
  pairSameEpisodes,
  profileEpisode,
  toIgnoredTitleWords,
  type EpisodeProfile,
} from "@shared/episodes/episode-matching";
import type { RememberedEpisode } from "@shared/episodes/remembered-episode";
import { estimateSoundSizeBytes } from "@shared/episodes/size-estimate";
import { SOURCE_KINDS } from "@shared/sources/source-kinds";

/** One source's entry of an episode. */
export interface ChannelEpisodeEntry {
  source: Source;
  episode: SourceEpisode;
  /** The entry's episode key (see `createEpisodeKey`). */
  key: string;
}

/**
 * A channel's episode as the pages show it, with the entries behind it: one per source that has it, in
 * the channel's order of sources, so the first is the one it is taken from.
 */
export interface ChannelEpisodeRow {
  episode: ChannelEpisode;
  entries: ChannelEpisodeEntry[];
  /** The key it is remembered under as downloaded or hidden; null when it is neither. */
  rememberedKey: string | null;
}

/** What a channel's list of episodes is built from. */
export interface ChannelEpisodeListInput {
  channel: Channel;
  /** The list each source last gave, by source id (a source not checked yet has none). */
  episodesBySourceId: ReadonlyMap<string, readonly SourceEpisode[]>;
  /** Every remembered episode, of any channel. */
  rememberedEpisodes: readonly RememberedEpisode[];
  /** The quality converted sound gets, for the size estimates. */
  convertedSoundQuality: Pick<SoundQuality, "bitrateKilobitsPerSecond">;
  now: Date;
}

/** The entries of one episode while the list is built, with what matching reads of it. */
interface EntryGroup {
  entries: ChannelEpisodeEntry[];
  profile: EpisodeProfile;
}

/**
 * Builds a channel's list of episodes, newest first: what passes each source's filters and the channel's
 * length filter, an episode found on several sources once, each marked new, downloaded, hidden, or older.
 */
export function buildChannelEpisodeRows(input: ChannelEpisodeListInput): ChannelEpisodeRow[] {
  const { channel, now } = input;
  const ignoredWords = toIgnoredTitleWords([
    channel.name,
    ...channel.sources.map((source) => source.name),
  ]);
  const groups = groupEntriesByEpisode(input, ignoredWords);
  const rememberedByGroup = findRememberedEpisodes(
    groups,
    input.rememberedEpisodes,
    channel.id,
    (remembered) => profileEpisode(remembered, ignoredWords, now),
  );
  return groups
    .map((group, index) => toRow(group, rememberedByGroup.get(index) ?? null, input))
    .sort(compareNewestFirst);
}

/** Collects every source's passing entries, joining those that are the same episode into one group. */
function groupEntriesByEpisode(
  input: ChannelEpisodeListInput,
  ignoredWords: ReadonlySet<string>,
): EntryGroup[] {
  const groups: EntryGroup[] = [];
  for (const source of input.channel.sources) {
    const newGroups = listPassingEntries(source, input).map((entry) => ({
      entries: [entry],
      profile: profileEpisode(entry.episode, ignoredWords, input.now),
    }));
    // Entries of one source are never the same episode; they join the groups of the sources before it
    const pairs = pairSameEpisodes(
      groups.map((group) => group.profile),
      newGroups.map((group) => group.profile),
      pairGroupsByKey(groups, newGroups),
    );
    newGroups.forEach((newGroup, index) => {
      const pairedGroup = groups[pairs.get(index) ?? -1];
      if (pairedGroup) {
        pairedGroup.entries.push(...newGroup.entries);
      }
    });
    groups.push(...newGroups.filter((_, index) => !pairs.has(index)));
  }
  return groups;
}

/**
 * Pairs the groups that have an entry of the same key: the same episode, whatever its titles say (e.g. a
 * YouTube video and its copy on Kolel, which knows its YouTube id).
 *
 * @returns For each paired new group (by its place), the place of its partner in the groups.
 */
function pairGroupsByKey(
  groups: readonly EntryGroup[],
  newGroups: readonly EntryGroup[],
): Map<number, number> {
  const groupIndexByKey = new Map(
    groups.flatMap((group, index) => group.entries.map((entry) => [entry.key, index] as const)),
  );
  return new Map(
    newGroups.flatMap((newGroup, newIndex) => {
      const partnerIndex = newGroup.entries
        .map((entry) => groupIndexByKey.get(entry.key))
        .find((index) => index !== undefined);
      return partnerIndex === undefined ? [] : [[newIndex, partnerIndex] as const];
    }),
  );
}

/** Returns a source's entries that pass its own filters and the channel's length filter. */
function listPassingEntries(source: Source, input: ChannelEpisodeListInput): ChannelEpisodeEntry[] {
  const family = SOURCE_KINDS[source.kindId].episodeFamily;
  return (input.episodesBySourceId.get(source.id) ?? [])
    .filter(
      (episode) =>
        passesSourceFilters(episode, source) &&
        passesLengthFilter(episode.lengthSeconds, input.channel),
    )
    .map((episode) => ({ source, episode, key: createEpisodeKey(family, episode.id) }));
}

/**
 * Finds what the user did with each group's episode: by the keys of its entries, and, for an episode
 * remembered from this channel under a key no source lists any more (it was taken from a source that has
 * since dropped it or was removed), by its title, time, and length.
 *
 * @returns The remembered episode of each remembered group, by the group's place.
 */
function findRememberedEpisodes(
  groups: readonly EntryGroup[],
  rememberedEpisodes: readonly RememberedEpisode[],
  channelId: string,
  profileRemembered: (remembered: RememberedEpisode) => EpisodeProfile,
): Map<number, RememberedEpisode> {
  const rememberedByKey = new Map(rememberedEpisodes.map((episode) => [episode.key, episode]));
  const rememberedByGroup = new Map<number, RememberedEpisode>();
  const listedKeys = new Set<string>();
  groups.forEach((group, index) => {
    const groupRemembered = group.entries.flatMap((entry) => {
      listedKeys.add(entry.key);
      return rememberedByKey.get(entry.key) ?? [];
    });
    // An episode both hidden (on one source) and downloaded (from another) is a downloaded one
    const remembered =
      groupRemembered.find((episode) => episode.state === "downloaded") ?? groupRemembered[0];
    if (remembered) {
      rememberedByGroup.set(index, remembered);
    }
  });

  const unlistedRemembered = rememberedEpisodes.filter(
    (episode) => episode.channelId === channelId && !listedKeys.has(episode.key),
  );
  const openGroupIndexes = groups.flatMap((_, index) =>
    rememberedByGroup.has(index) ? [] : [index],
  );
  const pairs = pairAlikeEpisodes(
    unlistedRemembered.map(profileRemembered),
    openGroupIndexes.map((index) => (groups[index] as EntryGroup).profile),
  );
  for (const [openIndex, rememberedIndex] of pairs) {
    const groupIndex = openGroupIndexes[openIndex];
    const remembered = unlistedRemembered[rememberedIndex];
    if (groupIndex !== undefined && remembered) {
      rememberedByGroup.set(groupIndex, remembered);
    }
  }
  return rememberedByGroup;
}

/** Makes the row of one episode from its entries: what the first source says, completed by the others. */
function toRow(
  group: EntryGroup,
  remembered: RememberedEpisode | null,
  input: ChannelEpisodeListInput,
): ChannelEpisodeRow {
  // Cast: a group is made with its first entry
  const taken = group.entries[0] as ChannelEpisodeEntry;
  const dated = findBestDatedEpisode(group.entries);
  const episodeDate = dated.publishedAt ?? taken.episode.foundAt;
  const lengthSeconds =
    group.entries.find((entry) => entry.episode.lengthSeconds !== null)?.episode.lengthSeconds ??
    null;
  return {
    entries: group.entries,
    rememberedKey: remembered?.key ?? null,
    episode: {
      key: taken.key,
      channelId: input.channel.id,
      title: taken.episode.title,
      pageUrl:
        group.entries.find((entry) => entry.episode.pageUrl !== null)?.episode.pageUrl ?? null,
      publishedAt: episodeDate,
      isPublishedAtApproximate: dated.publishedAt !== null && dated.isPublishedAtApproximate,
      lengthSeconds,
      estimatedSizeBytes: estimateSoundSizeBytes(
        { sizeBytes: taken.episode.sizeBytes, lengthSeconds },
        taken.source.kindId,
        input.convertedSoundQuality,
      ),
      mark: markEpisode(remembered?.state ?? null, episodeDate, input.channel, input.now),
      sourceIds: group.entries.map((entry) => entry.source.id),
    },
  };
}

/** Returns the entry whose time is the best known: an exact one before a rough one before none. */
function findBestDatedEpisode(entries: readonly ChannelEpisodeEntry[]): SourceEpisode {
  const episodes = entries.map((entry) => entry.episode);
  return (
    episodes.find((episode) => episode.publishedAt !== null && !episode.isPublishedAtApproximate) ??
    episodes.find((episode) => episode.publishedAt !== null) ??
    // Cast: a group is made with its first entry
    (episodes[0] as SourceEpisode)
  );
}

/** Orders rows newest first; those whose time is not known come last, in their sources' order. */
function compareNewestFirst(one: ChannelEpisodeRow, other: ChannelEpisodeRow): number {
  const oneTime = one.episode.publishedAt === null ? null : Date.parse(one.episode.publishedAt);
  const otherTime =
    other.episode.publishedAt === null ? null : Date.parse(other.episode.publishedAt);
  if (oneTime === null || otherTime === null) {
    return (oneTime === null ? 1 : 0) - (otherTime === null ? 1 : 0);
  }
  return otherTime - oneTime;
}
