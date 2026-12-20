/**
 * The scheme of the addresses through which the pages show pictures: the main process fetches each
 * picture once, keeps it, and answers these addresses from what it keeps.
 */
export const PICTURE_SCHEME = "app-picture";

/** The host part of every picture address (which picture is meant is said by a parameter). */
const PICTURE_HOST = "picture";

/** The parameter that carries the picture's own web address. */
const PICTURE_URL_PARAMETER = "url";

/** Returns the address, for a page's `<img src>`, that shows a picture by its web address. */
export function createPictureAddress(pictureUrl: string): string {
  return `${PICTURE_SCHEME}://${PICTURE_HOST}/?${PICTURE_URL_PARAMETER}=${encodeURIComponent(pictureUrl)}`;
}

/**
 * Returns the web address of the picture that a picture address shows; null when the address is not a
 * picture address.
 */
export function readPictureUrl(pictureAddress: string): string | null {
  if (!URL.canParse(pictureAddress)) {
    return null;
  }
  const address = new URL(pictureAddress);
  return address.protocol === `${PICTURE_SCHEME}:`
    ? address.searchParams.get(PICTURE_URL_PARAMETER)
    : null;
}
