import { z } from "zod";

/** The type Google Drive gives its folders. */
export const DRIVE_FOLDER_TYPE = "application/vnd.google-apps.folder";

/** A file or a folder in Google Drive. */
export interface DriveItem {
  id: string;
  name: string;
  isFolder: boolean;
  /** How large its content is; 0 for what has none (a folder, one of Google's own documents). */
  sizeBytes: number;
  /** The MD5 checksum of its content, in hexadecimal digits; null for what has none. */
  md5: string | null;
  createdAtMilliseconds: number;
  modifiedAtMilliseconds: number;
  isTrashed: boolean;
  /** The ids of the folders it lies in, as far as whoever asks can see them. */
  parentIds: string[];
  /** What was written beside it for whoever can see it, by name. */
  properties: Record<string, string>;
}

/** What Google Drive is asked to tell of a file or a folder, in its own names. */
export const DRIVE_ITEM_FIELDS =
  "id,name,mimeType,size,md5Checksum,createdTime,modifiedTime,trashed,parents,properties";

const TIME_SCHEMA = z.string().transform((time) => Date.parse(time) || 0);

/** Reads a file or a folder from what Google Drive tells of it when asked for `DRIVE_ITEM_FIELDS`. */
export const driveItemSchema: z.ZodType<DriveItem, unknown> = z
  .object({
    id: z.string().min(1),
    name: z.string(),
    mimeType: z.string().catch(""),
    size: z.coerce.number().nonnegative().catch(0),
    md5Checksum: z.string().nullable().catch(null),
    createdTime: TIME_SCHEMA.catch(0),
    modifiedTime: TIME_SCHEMA.catch(0),
    trashed: z.boolean().catch(false),
    parents: z.array(z.string()).catch([]),
    properties: z.record(z.string(), z.string()).catch({}),
  })
  .transform((item) => ({
    id: item.id,
    name: item.name,
    isFolder: item.mimeType === DRIVE_FOLDER_TYPE,
    sizeBytes: item.size,
    md5: item.md5Checksum,
    createdAtMilliseconds: item.createdTime,
    modifiedAtMilliseconds: item.modifiedTime,
    isTrashed: item.trashed,
    parentIds: item.parents,
    properties: item.properties,
  }));
