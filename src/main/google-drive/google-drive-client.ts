import { z } from "zod";
import { readDriveFile } from "./drive-download";
import {
  DRIVE_FOLDER_TYPE,
  DRIVE_ITEM_FIELDS,
  driveItemSchema,
  type DriveItem,
} from "./drive-item";
import { uploadToDrive, type DriveFileUpload, type UploadedDriveFile } from "./drive-upload";
import type { GoogleAddresses } from "./google-addresses";
import { parseGoogleAnswer, readGoogleAnswer } from "./google-answers";
import { GoogleRefusal } from "./google-failures";
import type { GoogleRequests } from "./google-requests";

/** How many folders are asked for in one question where Google tells what lies in which. */
const FOLDERS_PER_QUESTION = 40;

/** How many questions are asked at the same time. */
const CONCURRENT_QUESTIONS = 8;

/** How much one answer of a search brings at most: as much as Google allows. */
const ITEMS_PER_ANSWER = 1000;

/** The name Google gives to the permission of whoever has an item's link. */
const LINK_PERMISSION_ID = "anyoneWithLink";

/** What a search in Google Drive found. */
interface DriveSearchResult {
  items: DriveItem[];
  /** False when Google says that it didn't look everywhere. */
  isWhole: boolean;
}

/** A folder to make in Google Drive. */
interface NewDriveFolder {
  name: string;
  /** The folder it goes into; Google Drive itself when not given. */
  parentId?: string;
  /** What only this app reads of it, by name. */
  appProperties?: Record<string, string>;
}

/** Whose a file or a folder in Google Drive is, by a name or an e-mail address at least. */
export interface DriveOwner {
  /** Their name; empty where Google doesn't tell it. */
  name: string;
  /** The e-mail address of their Google account; empty where Google doesn't tell it. */
  emailAddress: string;
}

/** The room of a Google account. */
export interface DriveSpace {
  freeBytes: number;
  totalBytes: number;
}

const SEARCH_ANSWER_SCHEMA = z.object({
  files: z.array(driveItemSchema),
  nextPageToken: z.string().optional(),
  incompleteSearch: z.boolean().catch(false),
});

/** Google leaves the limit out for an account that has none. */
const SPACE_ANSWER_SCHEMA = z.object({
  storageQuota: z.object({
    limit: z.coerce.number().positive().optional(),
    usage: z.coerce.number().nonnegative(),
  }),
});

const OWNERS_ANSWER_SCHEMA = z.object({
  owners: z.array(
    z.object({ displayName: z.string().catch(""), emailAddress: z.string().catch("") }),
  ),
});

const PERMISSIONS_ANSWER_SCHEMA = z.object({
  permissions: z.array(z.object({ id: z.string() })).catch([]),
});

/** A Google Drive, as whoever the requests are made for sees it: its files and folders, and sharing them. */
export class GoogleDriveClient {
  /**
   * @param arePlacesTold False where Google may not tell in which folder something lies, as to whoever has
   *   only a link: each folder is asked for by itself then.
   */
  constructor(
    private readonly requests: GoogleRequests,
    private readonly addresses: Pick<GoogleAddresses, "drive" | "driveUpload">,
    private readonly arePlacesTold = true,
  ) {}

  /**
   * Returns a file or a folder, also one that is in the trash; null when there is none of that id, or whoever
   * asks can't see it.
   */
  async findItem(itemId: string): Promise<DriveItem | null> {
    try {
      const { text } = await this.requests.ask(this.writeItemAddress(itemId), {
        parameters: { fields: DRIVE_ITEM_FIELDS },
      });
      return readGoogleAnswer(driveItemSchema, text);
    } catch (error) {
      return ignoreNotFound(error);
    }
  }

  /** Finds what lies directly in folders, without what is in the trash. */
  async listFolders(folderIds: readonly string[]): Promise<DriveSearchResult> {
    const questions = splitIntoParts(folderIds, this.arePlacesTold ? FOLDERS_PER_QUESTION : 1);
    const results: DriveSearchResult[] = [];
    for (const askedTogether of splitIntoParts(questions, CONCURRENT_QUESTIONS)) {
      results.push(...(await Promise.all(askedTogether.map((ids) => this.listAtOnce(ids)))));
    }
    return {
      items: results.flatMap(({ items }) => items),
      isWhole: results.every(({ isWhole }) => isWhole),
    };
  }

  /** Returns whose a file or a folder is; null where Google doesn't tell. */
  async findOwner(itemId: string): Promise<DriveOwner | null> {
    const { text } = await this.requests.ask(this.writeItemAddress(itemId), {
      parameters: { fields: "owners(displayName,emailAddress)" },
    });
    const [owner] = OWNERS_ANSWER_SCHEMA.safeParse(parseGoogleAnswer(text)).data?.owners ?? [];
    return owner === undefined || `${owner.displayName}${owner.emailAddress}` === ""
      ? null
      : { name: owner.displayName, emailAddress: owner.emailAddress };
  }

  /** Finds the folders that this app made with something of its own written to them. */
  async findOwnFolders(appProperty: readonly [name: string, value: string]): Promise<DriveItem[]> {
    const [name, value] = appProperty.map(writeText);
    const { items } = await this.search(
      `mimeType = ${writeText(DRIVE_FOLDER_TYPE)} and ` +
        `appProperties has { key=${name} and value=${value} }`,
    );
    return items;
  }

  /** Uploads a file (see `uploadToDrive`). */
  uploadFile(file: DriveFileUpload): Promise<UploadedDriveFile> {
    return uploadToDrive(file, this.requests, this.addresses.driveUpload);
  }

  /** Reads a file's content (see `readDriveFile`). */
  readContent(file: DriveItem, stopSignal?: AbortSignal): AsyncIterable<Buffer> {
    return readDriveFile(file, this.requests, this.addresses.drive, stopSignal);
  }

  async createFolder({ name, parentId, appProperties }: NewDriveFolder): Promise<DriveItem> {
    const { text } = await this.requests.ask(`${this.addresses.drive}/files`, {
      method: "POST",
      parameters: { fields: DRIVE_ITEM_FIELDS },
      data: {
        name,
        mimeType: DRIVE_FOLDER_TYPE,
        ...(parentId === undefined ? {} : { parents: [parentId] }),
        ...(appProperties === undefined ? {} : { appProperties }),
      },
    });
    return readGoogleAnswer(driveItemSchema, text);
  }

  async rename(itemId: string, name: string): Promise<void> {
    await this.requests.ask(this.writeItemAddress(itemId), { method: "PATCH", data: { name } });
  }

  /** Moves a file or a folder to Google Drive's trash; one that is gone already is no failure. */
  async moveToTrash(itemId: string): Promise<void> {
    await this.requests
      .ask(this.writeItemAddress(itemId), { method: "PATCH", data: { trashed: true } })
      .catch(ignoreNotFound);
  }

  /** Deletes a file or a folder for good. */
  async deleteForGood(itemId: string): Promise<void> {
    await this.requests.ask(this.writeItemAddress(itemId), { method: "DELETE" });
  }

  /** Reads the room of the account that is signed in; null for an account without a limit. */
  async readSpace(): Promise<DriveSpace | null> {
    const { text } = await this.requests.ask(`${this.addresses.drive}/about`, {
      parameters: { fields: "storageQuota(limit,usage)" },
    });
    const { limit, usage } = readGoogleAnswer(SPACE_ANSWER_SCHEMA, text).storageQuota;
    return limit === undefined
      ? null
      : { freeBytes: Math.max(0, limit - usage), totalBytes: limit };
  }

  /** Returns true when whoever has the link of an item can see and download it. */
  async isSharedByLink(itemId: string): Promise<boolean> {
    const { text } = await this.requests.ask(this.writeItemAddress(itemId), {
      parameters: { fields: "permissions(id)" },
    });
    const { permissions } = readGoogleAnswer(PERMISSIONS_ANSWER_SCHEMA, text);
    return permissions.some(({ id }) => id === LINK_PERMISSION_ID);
  }

  /** Lets whoever has the link of an item see and download it, with all that is in it. */
  async shareByLink(itemId: string): Promise<void> {
    await this.requests.ask(`${this.writeItemAddress(itemId)}/permissions`, {
      method: "POST",
      data: { type: "anyone", role: "reader" },
    });
  }

  /** Takes back what `shareByLink` allows. */
  async stopSharingByLink(itemId: string): Promise<void> {
    const address = `${this.writeItemAddress(itemId)}/permissions/${LINK_PERMISSION_ID}`;
    // What isn't shared (any more) needs nothing done
    await this.requests.ask(address, { method: "DELETE" }).catch(ignoreNotFound);
  }

  /** Finds what lies directly in folders with one question. */
  private async listAtOnce(folderIds: readonly string[]): Promise<DriveSearchResult> {
    const { items, isWhole } = await this.search(
      folderIds.map((id) => `${writeText(id)} in parents`).join(" or "),
    );
    return {
      items: this.arePlacesTold
        ? items
        : items.map((item) => ({ ...item, parentIds: [...folderIds] })),
      isWhole,
    };
  }

  /** Finds everything that isn't in the trash and answers to a condition, in Google's own terms. */
  private async search(condition: string): Promise<DriveSearchResult> {
    const items: DriveItem[] = [];
    let isWhole = true;
    let pageToken: string | undefined;
    do {
      const { text } = await this.requests.ask(`${this.addresses.drive}/files`, {
        parameters: {
          q: `(${condition}) and trashed = false`,
          fields: `files(${DRIVE_ITEM_FIELDS}),nextPageToken,incompleteSearch`,
          pageSize: `${ITEMS_PER_ANSWER}`,
          ...(pageToken === undefined ? {} : { pageToken }),
        },
      });
      const page = readGoogleAnswer(SEARCH_ANSWER_SCHEMA, text);
      items.push(...page.files);
      isWhole &&= !page.incompleteSearch;
      pageToken = page.nextPageToken;
    } while (pageToken !== undefined);
    return { items, isWhole };
  }

  private writeItemAddress(itemId: string): string {
    return `${this.addresses.drive}/files/${encodeURIComponent(itemId)}`;
  }
}

/** Returns null for the refusal of what isn't there; throws any other failure on. */
function ignoreNotFound(error: unknown): null {
  if (error instanceof GoogleRefusal && error.isNotFound) {
    return null;
  }
  throw error;
}

/** Writes a text into a condition of a search. */
function writeText(text: string): string {
  return `'${text.replace(/[\\']/g, "\\$&")}'`;
}

function splitIntoParts<TItem>(items: readonly TItem[], partLength: number): TItem[][] {
  return Array.from({ length: Math.ceil(items.length / partLength) }, (_part, index) =>
    items.slice(index * partLength, (index + 1) * partLength),
  );
}
