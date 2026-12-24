import type { Source, TitleFilter, TitleTermsPlace } from "@shared/channels/channel";
import { isolateDirection } from "@shared/text/text-direction";
import { describeLengthFilter } from "@/channels/channel-summary";

/** Writes a list of words in quotes, e.g. `"Ep.", "Interview"`, each in its own language's direction. */
function quoteTerms(terms: readonly string[]): string {
  return terms.map((term) => `"${isolateDirection(term)}"`).join(", ");
}

function describePlace(place: TitleTermsPlace): string {
  return place === "start" ? "starting with" : "with";
}

/**
 * Writes a source's filters in a few words, e.g. `titles starting with "Ep.", at least 40 minutes`; "every
 * title" for a source that leaves nothing out.
 */
export function describeSourceFilters(source: Source): string {
  const lengthFilter = describeLengthFilter(source);
  const titleFilter = describeTitleFilter(source.titleFilter);
  return lengthFilter === null ? titleFilter : `${titleFilter}, ${lengthFilter}`;
}

/**
 * Writes a title filter in a few words, e.g. `titles starting with "Ep.", not with "Trailer"`; "every
 * title" for a filter that leaves nothing out.
 */
function describeTitleFilter(filter: TitleFilter): string {
  const parts = [
    ...(filter.includedTerms.length > 0
      ? [`titles ${describePlace(filter.includedTermsPlace)} ${quoteTerms(filter.includedTerms)}`]
      : []),
    ...(filter.excludedTerms.length > 0
      ? [`not ${describePlace(filter.excludedTermsPlace)} ${quoteTerms(filter.excludedTerms)}`]
      : []),
  ];
  return parts.length === 0 ? "every title" : parts.join(", ");
}
