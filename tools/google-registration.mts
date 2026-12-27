import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { GoogleRegistration } from "../src/main/google-drive/google-registration";

// What the app is registered with at Google (docs/guides/google-drive-registration.md), for whatever builds
// the app. It is in no file that is in git, as the repository is public.

/** The folder with the registration's files, in the project's folder. Git ignores it. */
const REGISTRATION_FOLDER_NAME = "google-registration";

/** The file with the app's API key, which Google shows as a text only. */
const API_KEY_FILE_NAME = "api-key.txt";

const API_KEY_PATTERN = /^[\w-]{20,}$/;

/** What the file that Google gives for a desktop app holds. */
/* eslint-disable @typescript-eslint/naming-convention -- Google's own names */
const CLIENT_FILE_SCHEMA = z.object({
  installed: z.object({ client_id: z.string().min(1), client_secret: z.string().min(1) }),
});
/* eslint-enable @typescript-eslint/naming-convention */

/**
 * Reads the registration to build into the app; returns null when the project has none: the app then doesn't
 * offer Google Drive. Fails when its files aren't what they should be.
 *
 * @param projectPath The project's folder.
 */
export function readRegistrationFiles(projectPath: string): GoogleRegistration | null {
  const folderPath = join(projectPath, REGISTRATION_FOLDER_NAME);
  if (!existsSync(folderPath)) {
    return null;
  }
  const { installed: client } = readClientFile(folderPath);
  return {
    client: { clientId: client.client_id, clientSecret: client.client_secret },
    apiKey: readApiKeyFile(folderPath),
  };
}

/** Reads the file that the app's API key was saved in. */
function readApiKeyFile(folderPath: string): string {
  const filePath = join(folderPath, API_KEY_FILE_NAME);
  const apiKey = existsSync(filePath) ? readFileSync(filePath, "utf8").trim() : "";
  if (!API_KEY_PATTERN.test(apiKey)) {
    throw new Error(
      `${folderPath} has to hold ${API_KEY_FILE_NAME} with the API key, and nothing else.`,
    );
  }
  return apiKey;
}

/** Reads the file that Google gave for the app: the folder's only JSON file, whatever its name. */
function readClientFile(folderPath: string): z.output<typeof CLIENT_FILE_SCHEMA> {
  const fileNames = readdirSync(folderPath).filter((name) => name.endsWith(".json"));
  const [fileName] = fileNames;
  if (fileName === undefined || fileNames.length > 1) {
    throw new Error(`${folderPath} has to hold exactly one JSON file: the one Google gave.`);
  }
  const content = CLIENT_FILE_SCHEMA.safeParse(
    JSON.parse(readFileSync(join(folderPath, fileName), "utf8")),
  );
  if (!content.success) {
    throw new Error(
      `The JSON file in ${folderPath} isn't one that Google gives for a desktop app.`,
    );
  }
  return content.data;
}
