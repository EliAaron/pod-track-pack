import type { Channel, Source, TitleFilter, TitleTermsPlace } from "@shared/channels/channel";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { isSourceOptionOn } from "@shared/sources/source-kinds";
import { YOUTUBE_OPTION_IDS } from "@shared/sources/youtube-kind-description";
import { toComparableText } from "@shared/text/comparable-text";

const SECONDS_PER_MINUTE = 60;

/**
 * Returns true when a title passes a title filter: it has any of the included words (or there are none),
 * and none of the words to leave out. Upper and lower case don't matter, in any language.
 */
export function passesTitleFilter(title: string, filter: TitleFilter): boolean {
  const comparableTitle = toComparableText(title);
  const includedTerms = toComparableTerms(filter.includedTerms);
  const excludedTerms = toComparableTerms(filter.excludedTerms);
  const hasIncludedTerm =
    includedTerms.length === 0 ||
    includedTerms.some((term) => hasTerm(comparableTitle, term, filter.includedTermsPlace));
  const hasExcludedTerm = excludedTerms.some((term) =>
    hasTerm(comparableTitle, term, filter.excludedTermsPlace),
  );
  return hasIncludedTerm && !hasExcludedTerm;
}

/** Returns a filter's words in their comparable form, the empty ones left out. */
function toComparableTerms(terms: readonly string[]): string[] {
  return terms.map(toComparableText).filter((term) => term.length > 0);
}

function hasTerm(comparableTitle: string, comparableTerm: string, place: TitleTermsPlace): boolean {
  return place === "start"
    ? comparableTitle.startsWith(comparableTerm)
    : comparableTitle.includes(comparableTerm);
}

/**
 * Returns true when an episode passes its source's filters: the title filter, the source's own length
 * limits, and the kind's own choices (a YouTube source's Shorts and finished live broadcasts).
 */
export function passesSourceFilters(
  episode: Pick<ListedEpisode, "title" | "form" | "lengthSeconds">,
  source: Pick<
    Source,
    "kindId" | "titleFilter" | "options" | "minimumLengthMinutes" | "maximumLengthMinutes"
  >,
): boolean {
  if (episode.form === "short" && !isSourceOptionOn(source, YOUTUBE_OPTION_IDS.shorts)) {
    return false;
  }
  if (
    episode.form === "liveBroadcast" &&
    !isSourceOptionOn(source, YOUTUBE_OPTION_IDS.liveBroadcasts)
  ) {
    return false;
  }
  return (
    passesTitleFilter(episode.title, source.titleFilter) &&
    passesLengthFilter(episode.lengthSeconds, source)
  );
}

/**
 * Returns true when a length passes a length filter (a channel's, or one source's). An episode whose
 * source states no length passes: it is shown, marked "length unknown".
 */
export function passesLengthFilter(
  lengthSeconds: number | null,
  limits: Pick<Channel, "minimumLengthMinutes" | "maximumLengthMinutes">,
): boolean {
  if (lengthSeconds === null) {
    return true;
  }
  const { minimumLengthMinutes, maximumLengthMinutes } = limits;
  const isLongEnough =
    minimumLengthMinutes === null || lengthSeconds >= minimumLengthMinutes * SECONDS_PER_MINUTE;
  const isShortEnough =
    maximumLengthMinutes === null || lengthSeconds <= maximumLengthMinutes * SECONDS_PER_MINUTE;
  return isLongEnough && isShortEnough;
}
