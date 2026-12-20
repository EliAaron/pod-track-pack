import { XMLParser } from "fast-xml-parser";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { isPlainObject } from "@shared/json/plain-object";
import { PlainFailure } from "../../failures/plain-failure";
import { createFeedEpisodeId } from "./feed-episode-id";
import { readFeedDate, readFeedLengthSeconds, tidyFeedText } from "./feed-values";

/** A podcast feed as the app reads it. */
export interface ParsedFeed {
  /** The show's name. */
  name: string;
  pictureUrl: string | null;
  /** Every entry that has a sound file, latest first. */
  episodes: ListedEpisode[];
}

/** The path of a feed's entries inside its XML. */
const ENTRY_PATH = "rss.channel.item";

/** An entry's long texts, which the app doesn't use: left out while parsing, to keep big feeds light. */
const UNUSED_ENTRY_TAGS = new Set([
  "description",
  "content:encoded",
  "itunes:summary",
  "itunes:subtitle",
]);

const feedXmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  // Values stay text: an id such as "0042" or a length such as "3444" is read by the app itself
  parseTagValue: false,
  trimValues: true,
  htmlEntities: true,
  isArray: (_tagName, tagPath) => tagPath === ENTRY_PATH,
  updateTag: (tagName, tagPath) =>
    !(
      UNUSED_ENTRY_TAGS.has(tagName) &&
      typeof tagPath === "string" &&
      tagPath.startsWith(`${ENTRY_PATH}.`)
    ),
});

/**
 * Reads a podcast feed (RSS) from its XML text. Fails plainly when the text is not a podcast feed, or
 * has no entry with a sound file.
 *
 * @param feedUrl The feed's address, which entries with a short id of their own are told apart by.
 */
export function parsePodcastFeed(feedXml: string, feedUrl: string): ParsedFeed {
  const show = readShowNode(feedXml);
  const entries = Array.isArray(show.item) ? show.item : [];
  const episodes = removeRepeatedIds(
    entries.flatMap((entry) => {
      const episode = isPlainObject(entry) ? readEntry(entry, feedUrl) : null;
      return episode ? [episode] : [];
    }),
  );
  if (episodes.length === 0) {
    throw new PlainFailure("This feed has no episodes with sound.");
  }
  return {
    name: tidyFeedText(readText(show.title)),
    pictureUrl: readPictureUrl(show),
    episodes: sortLatestFirst(episodes),
  };
}

/** Parses the XML and returns its show node (`rss.channel`); fails plainly when it has none. */
function readShowNode(feedXml: string): Record<string, unknown> {
  let parsedXml: unknown;
  try {
    parsedXml = feedXmlParser.parse(feedXml);
  } catch (error) {
    throw new PlainFailure("This address is not a podcast feed.", { cause: error });
  }
  const rss = isPlainObject(parsedXml) ? parsedXml.rss : undefined;
  const show = isPlainObject(rss) ? rss.channel : undefined;
  if (!isPlainObject(show)) {
    throw new PlainFailure("This address is not a podcast feed.");
  }
  return show;
}

/** Reads one entry; null for an entry without a sound file. */
function readEntry(entry: Record<string, unknown>, feedUrl: string): ListedEpisode | null {
  const enclosure = findSoundEnclosure(entry.enclosure);
  if (!enclosure) {
    return null;
  }
  const mediaUrl = readText(enclosure["@_url"]);
  const statedSizeBytes = Number(readText(enclosure["@_length"]));
  const pageUrl = readText(entry.link);
  return {
    id: createFeedEpisodeId({ guid: readText(entry.guid) || null, mediaUrl }, feedUrl),
    title: tidyFeedText(readText(entry.title)),
    publishedAt: readFeedDate(readText(entry.pubDate)),
    isPublishedAtApproximate: false,
    lengthSeconds: readFeedLengthSeconds(readText(entry["itunes:duration"])),
    sizeBytes: Number.isFinite(statedSizeBytes) && statedSizeBytes > 0 ? statedSizeBytes : null,
    mediaUrl,
    pageUrl: pageUrl === "" ? null : pageUrl,
    form: "regular",
  };
}

/** Returns an entry's sound file: its first enclosure stated as sound, otherwise its first with an address. */
function findSoundEnclosure(enclosureNode: unknown): Record<string, unknown> | null {
  const enclosures = (Array.isArray(enclosureNode) ? enclosureNode : [enclosureNode])
    .filter(isPlainObject)
    .filter((enclosure) => readText(enclosure["@_url"]) !== "");
  const statedAsSound = enclosures.find((enclosure) =>
    readText(enclosure["@_type"]).toLowerCase().startsWith("audio/"),
  );
  return statedAsSound ?? enclosures[0] ?? null;
}

/** Returns the show's picture: the podcast picture (`itunes:image`), otherwise the feed's own (`image`). */
function readPictureUrl(show: Record<string, unknown>): string | null {
  const podcastPicture = show["itunes:image"];
  const feedPicture = show.image;
  const pictureUrl =
    (isPlainObject(podcastPicture) ? readText(podcastPicture["@_href"]) : "") ||
    (isPlainObject(feedPicture) ? readText(feedPicture.url) : "");
  return pictureUrl === "" ? null : pictureUrl;
}

/**
 * Returns a node's text: the node itself when it is plain text, its text beside its attributes when it
 * has some (e.g. a guid with `isPermaLink`), and nothing for anything else.
 */
function readText(node: unknown): string {
  if (typeof node === "string") {
    return node.trim();
  }
  if (typeof node === "number") {
    return String(node);
  }
  return isPlainObject(node) ? readText(node["#text"]) : "";
}

/** Leaves out entries whose id an earlier entry already has (a feed repeating an entry). */
function removeRepeatedIds(episodes: ListedEpisode[]): ListedEpisode[] {
  const seenIds = new Set<string>();
  return episodes.filter((episode) => {
    const isRepeated = seenIds.has(episode.id);
    seenIds.add(episode.id);
    return !isRepeated;
  });
}

/** Orders episodes latest first, those without a time last, otherwise keeping the feed's order. */
function sortLatestFirst(episodes: ListedEpisode[]): ListedEpisode[] {
  const toSortValue = (episode: ListedEpisode) =>
    episode.publishedAt === null ? -Infinity : Date.parse(episode.publishedAt);
  return [...episodes].sort((first, second) => toSortValue(second) - toSortValue(first));
}
