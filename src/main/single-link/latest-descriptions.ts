import type { RecognizedLink } from "../sources/source-kind";

/** How many descriptions are kept. */
const KEPT_DESCRIPTION_COUNT = 20;

/**
 * What the latest links were described as, so that downloading what a link leads to doesn't ask for its
 * description again.
 */
export class LatestDescriptions<TDescription> {
  /** By the links in their tidy form, the oldest first. */
  private readonly descriptionsByLink = new Map<string, TDescription>();

  /** @param describeLink Finds what a link leads to. */
  constructor(private readonly describeLink: (link: RecognizedLink) => Promise<TDescription>) {}

  /** Finds what a link leads to as things are now, and keeps it. */
  async describe(recognizedLink: RecognizedLink): Promise<TDescription> {
    const description = await this.describeLink(recognizedLink);
    // Put last also when it was kept before, so the oldest one is the one that leaves
    this.descriptionsByLink.delete(recognizedLink.link);
    this.descriptionsByLink.set(recognizedLink.link, description);
    const [oldestLink] = this.descriptionsByLink.keys();
    if (this.descriptionsByLink.size > KEPT_DESCRIPTION_COUNT && oldestLink !== undefined) {
      this.descriptionsByLink.delete(oldestLink);
    }
    return description;
  }

  /** Returns what a link was described as; one no longer kept is described again. */
  async get(recognizedLink: RecognizedLink): Promise<TDescription> {
    return this.descriptionsByLink.get(recognizedLink.link) ?? this.describe(recognizedLink);
  }
}
