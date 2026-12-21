import { describe, expect, it } from "vitest";
import { createOpenTitleFilter, type TitleFilter } from "@shared/channels/channel";
import {
  passesLengthFilter,
  passesSourceFilters,
  passesTitleFilter,
} from "@shared/episodes/episode-filters";

function createFilter(changes: Partial<TitleFilter>): TitleFilter {
  return { ...createOpenTitleFilter(), ...changes };
}

describe("passesTitleFilter", () => {
  it("lets every title pass while the filter has no words", () => {
    expect(passesTitleFilter("Anything at all", createOpenTitleFilter())).toBe(true);
  });

  it("passes a title that has any of the included words, whatever the letter case", () => {
    const filter = createFilter({ includedTerms: ["sleep", "FOCUS"] });
    expect(passesTitleFilter("Tools for better Sleep", filter)).toBe(true);
    expect(passesTitleFilter("How to focus", filter)).toBe(true);
    expect(passesTitleFilter("Protein and strength", filter)).toBe(false);
  });

  it("leaves out a title that has any of the words to leave out", () => {
    const filter = createFilter({ includedTerms: ["show"], excludedTerms: ["rerun", "best of"] });
    expect(passesTitleFilter("The show, Monday", filter)).toBe(true);
    expect(passesTitleFilter("The show (RERUN)", filter)).toBe(false);
    expect(passesTitleFilter("Best Of the show", filter)).toBe(false);
  });

  it("ignores empty words and the spaces around a word", () => {
    const filter = createFilter({ includedTerms: ["  ", " news "], excludedTerms: [""] });
    expect(passesTitleFilter("Evening news", filter)).toBe(true);
    expect(passesTitleFilter("Evening music", filter)).toBe(false);
  });

  it("takes Hebrew words, with or without vowel points and with either kind of quotation mark", () => {
    const filter = createFilter({ includedTerms: ["הפטריוטים"] });
    expect(passesTitleFilter("הפטריוטים עם ינון מגל | 19.12.2026 | התוכנית המלאה", filter)).toBe(
      true,
    );
    expect(passesTitleFilter("הַפַּטְרִיּוֹטִים - קטע", filter)).toBe(true);
    expect(passesTitleFilter("המהדורה המרכזית", filter)).toBe(false);
    expect(passesTitleFilter('ראש המל"ל', createFilter({ includedTerms: ["המל״ל"] }))).toBe(true);
  });

  it("looks for the words only at the title's start when told to", () => {
    const showEpisodes = createFilter({
      includedTerms: ["Ep. ", "Ep "],
      includedTermsPlace: "start",
    });
    expect(
      passesTitleFilter("Ep. 2570 - EPSTEIN FALLOUT: It's Only Getting Worse", showEpisodes),
    ).toBe(true);
    expect(passesTitleFilter("Ep 123. An older one", showEpisodes)).toBe(true);
    expect(
      passesTitleFilter("Titans on Tomorrow Ep. 8 - What Happens If China Wins", showEpisodes),
    ).toBe(false);
    expect(passesTitleFilter("Friendly Fire: The Making of Confession", showEpisodes)).toBe(false);

    const otherStuff = createFilter({
      excludedTerms: ["Ep. ", "Ep "],
      excludedTermsPlace: "start",
    });
    expect(passesTitleFilter("Ep. 2570 - EPSTEIN FALLOUT", otherStuff)).toBe(false);
    expect(
      passesTitleFilter("Titans on Tomorrow Ep. 8 - What Happens If China Wins", otherStuff),
    ).toBe(true);
  });
});

describe("passesSourceFilters", () => {
  const youtubeSource = {
    kindId: "youtube" as const,
    titleFilter: createOpenTitleFilter(),
    minimumLengthMinutes: null,
    maximumLengthMinutes: null,
    options: {},
  };

  it("leaves Shorts out unless switched on", () => {
    const short = { title: "A short", form: "short" as const, lengthSeconds: 40 };
    expect(passesSourceFilters(short, youtubeSource)).toBe(false);
    expect(passesSourceFilters(short, { ...youtubeSource, options: { shorts: true } })).toBe(true);
  });

  it("includes finished live broadcasts unless switched off", () => {
    const broadcast = { title: "A broadcast", form: "liveBroadcast" as const, lengthSeconds: 3600 };
    expect(passesSourceFilters(broadcast, youtubeSource)).toBe(true);
    expect(
      passesSourceFilters(broadcast, { ...youtubeSource, options: { liveBroadcasts: false } }),
    ).toBe(false);
  });

  it("applies the title filter to what the options let through", () => {
    const source = {
      ...youtubeSource,
      titleFilter: createFilter({ includedTerms: ["full show"] }),
    };
    const episode = (title: string) => ({ title, form: "regular" as const, lengthSeconds: 3600 });
    expect(passesSourceFilters(episode("Monday - Full Show"), source)).toBe(true);
    expect(passesSourceFilters(episode("Monday - a clip"), source)).toBe(false);
  });

  it("applies the source's own length limits, e.g. a show's full episodes among its clips", () => {
    const fullEpisodes = { ...youtubeSource, minimumLengthMinutes: 40 };
    const episode = (lengthSeconds: number | null) => ({
      title: "EPSTEIN FALLOUT: It's Only Getting Worse From Here",
      form: "regular" as const,
      lengthSeconds,
    });
    expect(passesSourceFilters(episode(55 * 60), fullEpisodes)).toBe(true);
    expect(passesSourceFilters(episode(16 * 60), fullEpisodes)).toBe(false);
    expect(passesSourceFilters(episode(null), fullEpisodes)).toBe(true);
  });
});

describe("passesLengthFilter", () => {
  const between20And90 = { minimumLengthMinutes: 20, maximumLengthMinutes: 90 };

  it("passes lengths inside the limits, the limits themselves included", () => {
    expect(passesLengthFilter(20 * 60, between20And90)).toBe(true);
    expect(passesLengthFilter(45 * 60, between20And90)).toBe(true);
    expect(passesLengthFilter(90 * 60, between20And90)).toBe(true);
  });

  it("leaves out what is shorter or longer", () => {
    expect(passesLengthFilter(20 * 60 - 1, between20And90)).toBe(false);
    expect(passesLengthFilter(90 * 60 + 1, between20And90)).toBe(false);
  });

  it("has no limit where none is set", () => {
    expect(passesLengthFilter(5, { minimumLengthMinutes: null, maximumLengthMinutes: 90 })).toBe(
      true,
    );
    expect(
      passesLengthFilter(9 * 3600, { minimumLengthMinutes: 20, maximumLengthMinutes: null }),
    ).toBe(true);
  });

  it("passes an episode whose source states no length", () => {
    expect(passesLengthFilter(null, between20And90)).toBe(true);
  });
});
