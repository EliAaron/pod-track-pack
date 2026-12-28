import { describe, expect, it } from "vitest";
import {
  areSameEpisode,
  pairAlikeEpisodes,
  pairSameEpisodes,
  profileEpisode,
  toIgnoredTitleWords,
  type EpisodeProfile,
  type MatchableEpisode,
} from "@shared/episodes/episode-matching";

/** The time the YouTube lists below were made: their rough dates count from it. */
const NOW = new Date("2026-12-20T10:00:00.000Z");

function feedEntry(title: string, publishedAt: string, lengthSeconds: number): MatchableEpisode {
  return { title, publishedAt, isPublishedAtApproximate: false, lengthSeconds };
}

/** A YouTube list's entry: its date is rough, as the list gives it. */
function youtubeEntry(title: string, day: string, lengthSeconds: number): MatchableEpisode {
  return {
    title,
    publishedAt: `${day}T00:00:00.000Z`,
    isPublishedAtApproximate: true,
    lengthSeconds,
  };
}

function profile(episode: MatchableEpisode, showNames: readonly string[] = []): EpisodeProfile {
  return profileEpisode(episode, toIgnoredTitleWords(showNames), NOW);
}

// Real pairs, collected on 2026-12-20 from shows that are both in a podcast feed and on YouTube.
const ISRAEL_UPDATE_FEED = [
  feedEntry("Anti-zionist Coalition - Guest: Caroline Glick", "2026-12-17T17:00:00.000Z", 2863),
  feedEntry("The Israeli Red Green Alliance", "2026-12-09T23:00:00.000Z", 4728),
  feedEntry("The South Caucasus Cork", "2026-12-04T15:30:00.000Z", 4844),
  feedEntry("Sham Negotiations", "2026-11-24T23:00:00.000Z", 4029),
  feedEntry(
    "Are the Arab Parties Running the Show in the Knesset?",
    "2026-11-18T23:00:00.000Z",
    4335,
  ),
  feedEntry("The Coalition: Behind the Scenes", "2026-11-12T23:00:00.000Z", 5056),
  feedEntry("Eisenkot’s Dilemma", "2026-11-03T23:00:00.000Z", 5266),
  feedEntry("Here Are the Possible Scenarios", "2026-10-28T22:00:00.000Z", 4654),
  feedEntry("Wildly Different Polls - Who’s Right?", "2026-10-20T22:00:00.000Z", 2977),
];
const ISRAEL_UPDATE_YOUTUBE = [
  youtubeEntry("ANTI-ZIONIST COALITION - Guest: Caroline Glick", "2026-12-18", 2819),
  youtubeEntry("THE RED GREEN ALLIANCE - ISRAELI STYLE", "2026-12-10", 4684),
  youtubeEntry("ALMOST, ALMOST THERE.", "2026-12-06", 4800),
  youtubeEntry("SHAM NEGOTIATIONS", "2026-11-29", 3985),
  youtubeEntry("ARE THE ARAB PARTIES RUNNING THE SHOW IN THE KNESSET?", "2026-11-20", 4291),
  youtubeEntry("COALITION BUILDING: BEHIND THE SCENES", "2026-11-20", 5012),
  youtubeEntry("EISENKOT’S DILEMMA", "2026-11-20", 5222),
  youtubeEntry("HERE ARE THE POSSIBLE SCENARIOS", "2026-11-20", 4610),
  youtubeEntry("WILDLY DIFFERENT POLLS — WHO’S RIGHT?", "2026-11-20", 2933),
];

const SHOMER_SAF_FEED = [
  feedEntry(
    "הם יגלו שיש גבול למה שהימין מוכן לסבול. משמורת משותפת 59 עם עירית לינור וגדי טאוב",
    "2026-12-18T04:00:00.000Z",
    4202,
  ),
  feedEntry(
    "ניצן אלון צריך להחקר. במקום זה הוא מונה לראש המל״ל. שומר סף  424  עם תא״ל אורן סולומון",
    "2026-12-17T04:00:00.000Z",
    2925,
  ),
  feedEntry(
    "דגל התורה איבדה את מעמד הנהגת החרדים. שומר סף קצר עם אליהו לוי.",
    "2026-12-15T04:00:00.000Z",
    1436,
  ),
  feedEntry(
    "אירגוני הפשיעה הערבים - סכנה קיומית שהקואליציה הזאת רק תעצים. שומר סף קצר עם יניר מלך",
    "2026-12-14T04:00:00.000Z",
    1340,
  ),
];
const SHOMER_SAF_YOUTUBE = [
  youtubeEntry(
    "הם יגלו שיש גבול למה שהימין מוכן לסבול. משמורת משותפת 59 עם עירית לינור וגדי טאוב",
    "2026-12-19",
    4203,
  ),
  youtubeEntry(
    "ניצן אלון צריך להחקר. במקום זה הוא מונה לראש המל״ל. שומר סף  424  עם תא״ל אורן סולומון",
    "2026-12-18",
    2926,
  ),
  youtubeEntry(
    "דגל התורה איבדה את מעמד הנהגת החרדים. שומר סף קצר עם אליהו לוי.",
    "2026-12-16",
    1436,
  ),
  youtubeEntry(
    "אירגוני הפשיעה הערבים - סכנה קיומית שהקואליציה הזאת רק תעצים. שומר סף קצר עם יניר מלך",
    "2026-12-15",
    1341,
  ),
];

describe("areSameEpisode", () => {
  it("matches the same episode under the same title, in other letter case and punctuation", () => {
    for (const index of [0, 3, 4, 6, 7, 8]) {
      expect(
        areSameEpisode(
          profile(ISRAEL_UPDATE_FEED[index] as MatchableEpisode),
          profile(ISRAEL_UPDATE_YOUTUBE[index] as MatchableEpisode),
        ),
      ).toBe(true);
    }
  });

  it("matches titles written with some other words", () => {
    expect(
      areSameEpisode(
        profile(feedEntry("The Israeli Red Green Alliance", "2026-12-09T23:00:00.000Z", 4728)),
        profile(youtubeEntry("THE RED GREEN ALLIANCE - ISRAELI STYLE", "2026-12-10", 4684)),
      ),
    ).toBe(true);
    expect(
      areSameEpisode(
        profile(feedEntry("The Coalition: Behind the Scenes", "2026-11-12T23:00:00.000Z", 5056)),
        profile(youtubeEntry("COALITION BUILDING: BEHIND THE SCENES", "2026-11-20", 5012)),
      ),
    ).toBe(true);
  });

  it("matches Hebrew titles", () => {
    SHOMER_SAF_FEED.forEach((entry, index) => {
      expect(
        areSameEpisode(profile(entry), profile(SHOMER_SAF_YOUTUBE[index] as MatchableEpisode)),
      ).toBe(true);
    });
  });

  it("sets an episode's number and the show's name aside", () => {
    const showNames = ["The Ben Shapiro Show"];
    expect(
      areSameEpisode(
        profile(
          feedEntry(
            "Titans on Tomorrow Ep. 8 - What Happens If China Wins The AI Race?",
            "2026-12-19T15:00:00.000Z",
            3444,
          ),
          showNames,
        ),
        profile(
          youtubeEntry("What Happens If China Wins The AI Race?", "2026-12-19", 3310),
          showNames,
        ),
      ),
    ).toBe(true);
    expect(
      areSameEpisode(
        profile(
          feedEntry("Ep. 12 - The Big Interview", "2026-12-19T15:00:00.000Z", 3000),
          showNames,
        ),
        profile(
          feedEntry(
            "The Big Interview | The Ben Shapiro Show #12",
            "2026-12-19T18:00:00.000Z",
            3010,
          ),
          showNames,
        ),
      ),
    ).toBe(true);
  });

  it("doesn't match a short cut of an episode with the whole episode", () => {
    expect(
      areSameEpisode(
        profile(
          feedEntry(
            "Ep. 2570 - EPSTEIN FALLOUT: It's Only Getting Worse From Here",
            "2026-12-18T17:44:00.000Z",
            4011,
          ),
        ),
        profile(
          youtubeEntry("EPSTEIN FALLOUT: It's Only Getting Worse From Here", "2026-12-19", 972),
        ),
      ),
    ).toBe(false);
  });

  it("doesn't match episodes whose numbers differ", () => {
    expect(
      areSameEpisode(
        profile(feedEntry("Daily Briefing 451", "2026-12-18T06:00:00.000Z", 1200)),
        profile(feedEntry("Daily Briefing 452", "2026-12-19T06:00:00.000Z", 1210)),
      ),
    ).toBe(false);
    expect(
      areSameEpisode(
        profile(
          youtubeEntry("הפטריוטים עם ינון מגל | 19.12.2026 | התוכנית המלאה", "2026-12-19", 5211),
        ),
        profile(
          youtubeEntry("הפטריוטים עם ינון מגל | 18.12.2026 | התוכנית המלאה", "2026-12-18", 5180),
        ),
      ),
    ).toBe(false);
  });

  it("doesn't match alike titles that came out weeks apart", () => {
    expect(
      areSameEpisode(
        profile(feedEntry("Listener Questions", "2026-12-18T06:00:00.000Z", 3000)),
        profile(feedEntry("Listener Questions", "2026-11-18T06:00:00.000Z", 3010)),
      ),
    ).toBe(false);
  });

  it("doesn't match different episodes of one show that came out days apart", () => {
    expect(
      areSameEpisode(
        profile(SHOMER_SAF_FEED[0] as MatchableEpisode),
        profile(SHOMER_SAF_YOUTUBE[1] as MatchableEpisode),
      ),
    ).toBe(false);
  });

  it("lets a length or a time that is not known pass", () => {
    const stated = feedEntry("A Conversation About Sleep", "2026-12-18T06:00:00.000Z", 3000);
    expect(areSameEpisode(profile(stated), profile({ ...stated, lengthSeconds: null }))).toBe(true);
    expect(areSameEpisode(profile(stated), profile({ ...stated, publishedAt: null }))).toBe(true);
  });
});

describe("pairSameEpisodes", () => {
  it("pairs every episode of a show listed by two sources, also the one titled differently", () => {
    const pairs = pairSameEpisodes(
      ISRAEL_UPDATE_FEED.map((entry) => profile(entry)),
      ISRAEL_UPDATE_YOUTUBE.map((entry) => profile(entry)),
    );
    // "The South Caucasus Cork" is "ALMOST, ALMOST THERE.": the same time and nearly the same length
    expect([...pairs.entries()].sort(([one], [other]) => one - other)).toEqual(
      ISRAEL_UPDATE_FEED.map((_, index) => [index, index]),
    );
  });

  it("pairs by length alone only between lists that share several episodes by title", () => {
    const pairs = pairSameEpisodes(
      [profile(ISRAEL_UPDATE_FEED[2] as MatchableEpisode)],
      [profile(ISRAEL_UPDATE_YOUTUBE[2] as MatchableEpisode)],
    );
    expect(pairs.size).toBe(0);
  });

  it("keeps the pairs known already, and counts them among the shared episodes", () => {
    const first = ISRAEL_UPDATE_FEED.map((entry) => profile(entry));
    const second = ISRAEL_UPDATE_YOUTUBE.map((entry) => profile({ ...entry, title: "Untitled" }));
    expect(pairSameEpisodes(first, second).size).toBe(0);
    const knownPairs = new Map([
      [0, 0],
      [1, 1],
      [3, 3],
    ]);
    const pairs = pairSameEpisodes(first, second, knownPairs);
    expect(pairs.get(3)).toBe(3);
    expect(pairs.get(2)).toBe(2);
  });

  it("leaves an episode that only one source has without a partner", () => {
    const pairs = pairSameEpisodes(
      SHOMER_SAF_FEED.slice(1).map((entry) => profile(entry)),
      SHOMER_SAF_YOUTUBE.map((entry) => profile(entry)),
    );
    expect(pairs.has(0)).toBe(false);
    expect([...pairs.entries()].sort(([one], [other]) => one - other)).toEqual([
      [1, 0],
      [2, 1],
      [3, 2],
    ]);
  });
});

describe("pairAlikeEpisodes", () => {
  const monday = feedEntry("Morning briefing", "2026-12-14T05:00:00.000Z", 900);
  const tuesday = feedEntry("Morning briefing", "2026-12-15T05:00:00.000Z", 905);
  const wednesday = feedEntry("Morning briefing", "2026-12-16T05:00:00.000Z", 910);

  it("pairs a daily show's equally titled episodes each with its own day's", () => {
    const pairs = pairAlikeEpisodes(
      [monday, tuesday, wednesday].map((entry) => profile(entry)),
      [
        { ...wednesday, publishedAt: "2026-12-16T09:00:00.000Z" },
        { ...monday, publishedAt: "2026-12-14T09:00:00.000Z" },
        { ...tuesday, publishedAt: "2026-12-15T09:00:00.000Z" },
      ].map((entry) => profile(entry)),
    );
    expect([...pairs.entries()].sort(([one], [other]) => one - other)).toEqual([
      [0, 2],
      [1, 0],
      [2, 1],
    ]);
  });

  it("gives each entry one partner at most", () => {
    const pairs = pairAlikeEpisodes(
      [profile(monday)],
      [profile({ ...monday, publishedAt: "2026-12-14T09:00:00.000Z" }), profile(tuesday)],
    );
    expect([...pairs.entries()]).toEqual([[0, 0]]);
  });
});
