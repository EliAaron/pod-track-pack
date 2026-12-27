import { describe, expect, it } from "vitest";
import {
  changeChosenLibraryIds,
  findDestinationLibraryIds,
  keepKnownLibraryIds,
  listCommonAlbumKeys,
} from "./library-destinations";

const LIBRARY_IDS = ["player", "card", "drive"];

const CHANNELS = [
  { id: "health", name: "Health", tagName: "", mp3LibraryIds: ["drive", "player"] },
  { id: "news", name: "News channel", tagName: "News", mp3LibraryIds: ["card"] },
  { id: "history", name: "History", tagName: "", mp3LibraryIds: [] },
];

function findFor(origin: Partial<Parameters<typeof findDestinationLibraryIds>[0]>): string[] {
  return findDestinationLibraryIds(
    { channelId: null, albumName: "", chosenLibraryIds: null, ...origin },
    { channels: CHANNELS, libraryIds: LIBRARY_IDS },
  );
}

describe("findDestinationLibraryIds", () => {
  it("gives a channel's libraries, in the libraries' order", () => {
    expect(findFor({ channelId: "health", albumName: "Health" })).toEqual(["player", "drive"]);
  });

  it("goes by the channel also when its files got another album since", () => {
    expect(findFor({ channelId: "news", albumName: "Health" })).toEqual(["card"]);
  });

  it("gives the libraries chosen for a file, whatever its album's channel has", () => {
    expect(findFor({ albumName: "News", chosenLibraryIds: ["drive"] })).toEqual(["drive"]);
  });

  it("finds a file's channel by its album, letter case aside", () => {
    expect(findFor({ albumName: "news" })).toEqual(["card"]);
  });

  it("finds a file's channel by its album when the channel it came from is gone", () => {
    expect(findFor({ channelId: "removed", albumName: "News" })).toEqual(["card"]);
  });

  it("gives the first library for a file of no channel, and of a channel without a choice", () => {
    expect(findFor({ albumName: "Something else" })).toEqual(["player"]);
    expect(findFor({ channelId: "history", albumName: "History" })).toEqual(["player"]);
  });
});

describe("keepKnownLibraryIds", () => {
  it("leaves out a library that was removed", () => {
    expect(keepKnownLibraryIds(["removed", "card"], LIBRARY_IDS)).toEqual(["card"]);
  });

  it("gives the first library when the only chosen one was removed", () => {
    expect(keepKnownLibraryIds(["removed"], LIBRARY_IDS)).toEqual(["player"]);
  });

  it("gives nothing while there is no library", () => {
    expect(keepKnownLibraryIds(["card"], [])).toEqual([]);
  });
});

describe("listCommonAlbumKeys", () => {
  const sharedChannel = {
    id: "music",
    name: "Music",
    tagName: "Songs",
    mp3LibraryIds: ["card", "player"],
  };
  const choices = { channels: [...CHANNELS, sharedChannel], libraryIds: LIBRARY_IDS };

  it("gives the albums of the channels that go to both libraries", () => {
    expect([...listCommonAlbumKeys(["player", "drive"], choices)]).toEqual(["health"]);
    expect([...listCommonAlbumKeys(["card", "player"], choices)]).toEqual(["songs"]);
  });

  it("gives none where no channel goes to both", () => {
    expect(listCommonAlbumKeys(["card", "drive"], choices).size).toBe(0);
  });

  it("counts a channel without a choice for the first library alone", () => {
    expect(listCommonAlbumKeys(["player"], choices)).toContain("history");
    expect(listCommonAlbumKeys(["card"], choices)).not.toContain("history");
  });
});

describe("changeChosenLibraryIds", () => {
  it("adds a library in the libraries' order", () => {
    const change = { libraryId: "player", isChosen: true };
    expect(changeChosenLibraryIds(["drive"], change, LIBRARY_IDS)).toEqual(["player", "drive"]);
  });

  it("adds a library beside the first one where nothing was chosen yet", () => {
    const change = { libraryId: "card", isChosen: true };
    expect(changeChosenLibraryIds([], change, LIBRARY_IDS)).toEqual(["player", "card"]);
  });

  it("takes a library away", () => {
    const change = { libraryId: "player", isChosen: false };
    expect(changeChosenLibraryIds(["player", "drive"], change, LIBRARY_IDS)).toEqual(["drive"]);
  });

  it("keeps the last library", () => {
    const change = { libraryId: "drive", isChosen: false };
    expect(changeChosenLibraryIds(["drive"], change, LIBRARY_IDS)).toEqual(["drive"]);
  });
});
