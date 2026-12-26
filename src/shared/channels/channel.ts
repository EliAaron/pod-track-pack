import { z } from "zod";
import {
  completeObject,
  listOfValid,
  oneOfSetting,
  recordOfValid,
} from "@shared/settings/setting-schemas";
import { SOURCE_KIND_IDS, type SourceKindId } from "@shared/sources/source-kinds";

/** Where in a title a filter's words are looked for. */
export const TITLE_TERMS_PLACES = ["anywhere", "start"] as const;

/** Where in a title a filter's words are looked for: anywhere in it, or at its start. */
export type TitleTermsPlace = (typeof TITLE_TERMS_PLACES)[number];

/** A source's title filter: which episodes it gives, by their titles. */
export interface TitleFilter {
  /** An episode passes when its title has any of these (every title passes while there are none). */
  includedTerms: string[];
  includedTermsPlace: TitleTermsPlace;
  /** An episode is left out when its title has any of these. */
  excludedTerms: string[];
  excludedTermsPlace: TitleTermsPlace;
}

/** One place a channel's episodes come from. */
export interface Source {
  id: string;
  kindId: SourceKindId;
  /** The link the source was added with, in its kind's tidy form. */
  link: string;
  /** The source's own name, e.g. the show's. */
  name: string;
  pictureUrl: string | null;
  /** Where its kind reads it from (e.g. a feed's address), in the kind's own terms. */
  locator: Record<string, string>;
  titleFilter: TitleFilter;
  /** This source's episodes shorter than this are left out (besides the channel's limit); null for none. */
  minimumLengthMinutes: number | null;
  /** This source's episodes longer than this are left out (besides the channel's limit); null for none. */
  maximumLengthMinutes: number | null;
  /** The values of its kind's options that differ from their defaults or were set (see `SOURCE_KINDS`). */
  options: Record<string, boolean>;
}

/** The user's own named group of sources, whose episodes are tagged as one album. */
export interface Channel {
  id: string;
  name: string;
  /** The album its MP3 files are tagged with; empty for the channel's name (see `getChannelTagName`). */
  tagName: string;
  /** How many days an episode stays worth hearing; null for always. */
  relevanceDays: number | null;
  /** Episodes shorter than this are left out; null for no limit. */
  minimumLengthMinutes: number | null;
  /** Episodes longer than this are left out; null for no limit. */
  maximumLengthMinutes: number | null;
  /** New episodes are downloaded without being asked. */
  isDownloadedAutomatically: boolean;
  /**
   * The MP3 libraries its files go to, by their ids; none for the first library (see
   * `keepKnownLibraryIds`).
   */
  mp3LibraryIds: string[];
  /** When the channel was added (ISO time). */
  addedAt: string;
  /** Its sources, in the order an episode found on several of them is taken from. */
  sources: Source[];
}

/** A title filter that every title passes. */
export function createOpenTitleFilter(): TitleFilter {
  return {
    includedTerms: [],
    includedTermsPlace: "anywhere",
    excludedTerms: [],
    excludedTermsPlace: "anywhere",
  };
}

/** Returns the album a channel's files are tagged with: its tag name, or its name when it has none. */
export function getChannelTagName(channel: Pick<Channel, "name" | "tagName">): string {
  return channel.tagName.trim() || channel.name.trim();
}

/** Returns a channel's picture: that of its first source that has one. */
export function findChannelPictureUrl(channel: Pick<Channel, "sources">): string | null {
  return channel.sources.find((source) => source.pictureUrl !== null)?.pictureUrl ?? null;
}

const titleFilterSchema = completeObject({
  includedTerms: listOfValid(z.string()).catch([]),
  includedTermsPlace: oneOfSetting(TITLE_TERMS_PLACES, "anywhere"),
  excludedTerms: listOfValid(z.string()).catch([]),
  excludedTermsPlace: oneOfSetting(TITLE_TERMS_PLACES, "anywhere"),
});

const sourceSchema = z.object({
  id: z.string().min(1),
  kindId: z.enum(SOURCE_KIND_IDS),
  link: z.string().min(1),
  name: z.string().catch(""),
  pictureUrl: z.string().nullable().catch(null),
  locator: recordOfValid(z.string()).catch({}),
  titleFilter: titleFilterSchema,
  minimumLengthMinutes: z.number().nonnegative().nullable().catch(null),
  maximumLengthMinutes: z.number().positive().nullable().catch(null),
  options: recordOfValid(z.boolean()).catch({}),
});

/**
 * A stored or received channel. One without an id or a name is not valid; anything else missing or not
 * valid gets its default, and a source that can't be read is left out.
 */
export const channelSchema: z.ZodType<Channel, unknown> = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  tagName: z.string().catch(""),
  relevanceDays: z.number().int().positive().nullable().catch(null),
  minimumLengthMinutes: z.number().nonnegative().nullable().catch(null),
  maximumLengthMinutes: z.number().positive().nullable().catch(null),
  isDownloadedAutomatically: z.boolean().catch(false),
  mp3LibraryIds: listOfValid(z.string().min(1)).catch([]),
  addedAt: z.iso.datetime().catch(() => new Date(0).toISOString()),
  sources: listOfValid(sourceSchema).catch([]),
});
