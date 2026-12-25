import type { LinkedFile } from "@shared/single-link/linked-file";
import { PlainFailure } from "../failures/plain-failure";
import { readContentDisposition } from "../network/content-disposition";
import { readMediaType } from "../network/media-type";
import { lookUpWebFile } from "../network/web-file-lookup";
import { isWebPageAnswer } from "../network/web-page-answer";
import { isFeedStart } from "../sources/podcast-feed/feed-start";
import { createLinkedFileName, describeFileType } from "./linked-file-name";

/**
 * Finds the file a link leads to: its name, type, and size, as its server states them. Fails plainly where
 * the link leads to a web page or a podcast feed instead.
 */
export async function describeLinkedFile(link: string, signal: AbortSignal): Promise<LinkedFile> {
  const facts = await lookUpWebFile(link, signal);
  if (isWebPageAnswer(facts)) {
    throw new PlainFailure("This link leads to a web page, not to an episode, a video, or a file.");
  }
  if (isFeedStart(facts.textStart)) {
    throw new PlainFailure("This is a podcast feed. Add it on the Channels screen.");
  }
  const name = createLinkedFileName({
    statedName: readContentDisposition(facts.contentDisposition).fileName,
    addresses: [facts.url, link],
    mediaType: readMediaType(facts.contentType),
  });
  return {
    link,
    key: `linkedFile:${link}`,
    name,
    typeLabel: describeFileType(name),
    sizeBytes: facts.sizeBytes,
  };
}
