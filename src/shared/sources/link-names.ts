import { SOURCE_KINDS } from "./source-kinds";

const alternatives = new Intl.ListFormat("en", { type: "disjunction" });

/** Names the links a source can be added by, e.g. "YouTube, Apple Podcasts, or a podcast feed". */
export function nameSourceLinks(): string {
  return alternatives.format(Object.values(SOURCE_KINDS).map((kind) => kind.linkName));
}

/** Names the links one item can be downloaded by, e.g. "YouTube, Apple Podcasts, or any file". */
export function nameItemLinks(): string {
  const itemKinds = Object.values(SOURCE_KINDS).filter((kind) => kind.hasItemLinks);
  return alternatives.format([...itemKinds.map((kind) => kind.linkName), "any file"]);
}
