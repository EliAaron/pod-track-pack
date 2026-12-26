import { describe, expect, it } from "vitest";
import type { Download } from "@shared/downloads/download";
import type { Mp3LibraryAlbum, Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import { getRowKey, type ListedAlbum } from "@/mp3-library-lists/listed-file";
import { listToSendAlbums } from "./to-send-list";

function file(albumName: string, name: string): Mp3LibraryFile {
  return {
    relativePath: `${albumName}\\${name}`,
    name,
    albumTag: albumName,
    titleTag: null,
    pageUrl: null,
    plannedChanges: null,
    sizeBytes: 1000,
  };
}

function album(name: string, ...fileNames: string[]): Mp3LibraryAlbum {
  return { name, files: fileNames.map((fileName) => file(name, fileName)) };
}

function download(id: string, albumName: string, title: string): Download {
  return {
    id,
    form: "sound",
    episodeKey: id,
    channelId: null,
    chosenLibraryIds: null,
    title,
    pageUrl: null,
    albumName,
    qualityLabel: null,
    estimatedSizeBytes: null,
    state: "fetching",
    fetchedFraction: 0.4,
    receivedBytes: 400,
    totalBytes: 1000,
    convertedFraction: null,
    fetchSpeedBytesPerSecond: null,
    times: null,
    endedAtMilliseconds: null,
    failureReason: null,
    retryAtMilliseconds: null,
    filePath: null,
  };
}

function listRows(albums: readonly ListedAlbum[]): string[] {
  return albums.flatMap((listed) => [
    `[${listed.name}]`,
    ...listed.files.map((listedFile) => `${listedFile.name} (${getRowKey(listedFile)})`),
  ]);
}

describe("listToSendAlbums", () => {
  const waitingAlbums = [album("Health", "01.12 Sleep.mp3", "10.12 Run.mp3")];

  it("has the waiting files as they are while nothing is downloaded", () => {
    const albums = listToSendAlbums({ waitingAlbums, downloadsToCome: [], downloadedFiles: [] });
    expect(albums).toEqual(waitingAlbums);
  });

  it("shows a download to come in its album, letter case aside, at the place of its title", () => {
    const albums = listToSendAlbums({
      waitingAlbums,
      downloadsToCome: [download("d1", "health", "Food"), download("d2", "News", "Today")],
      downloadedFiles: [],
    });
    expect(listRows(albums)).toEqual([
      "[Health]",
      "01.12 Sleep.mp3 (Health\\01.12 Sleep.mp3)",
      "10.12 Run.mp3 (Health\\10.12 Run.mp3)",
      "Food (download:d1)",
      "[News]",
      "Today (download:d2)",
    ]);
    expect(albums[0]?.files[2]?.download?.id).toBe("d1");
  });

  it("keeps the download's row for the file that took its place", () => {
    const albums = listToSendAlbums({
      waitingAlbums,
      downloadsToCome: [],
      downloadedFiles: [{ downloadId: "d1", relativePath: "Health\\10.12 Run.mp3" }],
    });
    expect(listRows(albums)).toEqual([
      "[Health]",
      "01.12 Sleep.mp3 (Health\\01.12 Sleep.mp3)",
      "10.12 Run.mp3 (download:d1)",
    ]);
    expect(albums[0]?.files[1]?.download).toBeUndefined();
    expect(albums[0]?.files[1]?.relativePath).toBe("Health\\10.12 Run.mp3");
  });

  it("gives a file downloaded again the row of its latest download", () => {
    const albums = listToSendAlbums({
      waitingAlbums,
      downloadsToCome: [],
      downloadedFiles: [
        { downloadId: "d1", relativePath: "Health\\10.12 Run.mp3" },
        { downloadId: "d2", relativePath: "Health\\10.12 Run.mp3" },
      ],
    });
    expect(listRows(albums)).toContain("10.12 Run.mp3 (download:d2)");
  });
});
