import { protocol } from "electron";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { PICTURE_SCHEME, readPictureUrl } from "@shared/pictures/picture-address";
import { PlainFailure } from "../failures/plain-failure";
import type { PictureCache } from "./picture-cache";
import { findPictureContentType } from "./picture-format";

/**
 * Makes the pictures' scheme one a page may load pictures from (a standard, secure scheme). Must be
 * called before the app is ready; Electron takes all such schemes in one call, so a further scheme of
 * this sort would have to join this one.
 */
export function registerPictureScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: PICTURE_SCHEME, privileges: { standard: true, secure: true } },
  ]);
}

/**
 * Answers the pages' picture addresses (see `createPictureAddress`) from the kept pictures, fetching one
 * that isn't kept yet. Call once the app is ready.
 */
export function handlePictureRequests(pictureCache: PictureCache): void {
  protocol.handle(PICTURE_SCHEME, (request) => answerPictureRequest(request.url, pictureCache));
}

/** Answers one picture address with the picture's file; a picture that can't be had is "not found". */
async function answerPictureRequest(
  pictureAddress: string,
  pictureCache: PictureCache,
): Promise<Response> {
  const pictureUrl = readPictureUrl(pictureAddress);
  if (pictureUrl === null) {
    return new Response(null, { status: 400 });
  }
  try {
    const filePath = await pictureCache.getPictureFilePath(pictureUrl);
    const contentType = findPictureContentType(extname(filePath)) ?? "application/octet-stream";
    return new Response(await readFile(filePath), { headers: { "content-type": contentType } });
  } catch (error) {
    if (!(error instanceof PlainFailure)) {
      console.error("A picture could not be given to the page.", error);
    }
    return new Response(null, { status: 404 });
  }
}
