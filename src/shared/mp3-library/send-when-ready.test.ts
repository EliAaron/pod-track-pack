import { describe, expect, it } from "vitest";
import type { Download } from "@shared/downloads/download";
import {
  createSendWhenReadyMarks,
  isDownloadSentWhenReady,
  isWaitingFileSentWhenReady,
  keepMarksOf,
  leaveMarkedFiles,
  listDownloadsToCome,
  markFiles,
  moveMarkToFile,
  type FilesToSendSelection,
} from "./send-when-ready";

/** Names files of the To send list: waiting files by path, downloads by id. */
function nameFiles(relativePaths: string[], downloadIds: string[] = []): FilesToSendSelection {
  return { relativePaths, downloadIds };
}

describe("the Send when ready marks", () => {
  it("mark no file by default while files aren't sent by themselves", () => {
    const marks = createSendWhenReadyMarks(false);
    expect(isWaitingFileSentWhenReady(marks, "Album/a.mp3")).toBe(false);
    expect(isDownloadSentWhenReady(marks, "download-1")).toBe(false);
  });

  it("mark every file by default while files are sent by themselves", () => {
    const marks = createSendWhenReadyMarks(true);
    expect(isWaitingFileSentWhenReady(marks, "Album/a.mp3")).toBe(true);
    expect(isDownloadSentWhenReady(marks, "download-1")).toBe(true);
  });

  it("mark the named files only", () => {
    const marks = markFiles(
      createSendWhenReadyMarks(false),
      nameFiles(["Album/a.mp3"], ["download-1"]),
      true,
    );
    expect(isWaitingFileSentWhenReady(marks, "Album/a.mp3")).toBe(true);
    expect(isWaitingFileSentWhenReady(marks, "Album/b.mp3")).toBe(false);
    expect(isDownloadSentWhenReady(marks, "download-1")).toBe(true);
    expect(isDownloadSentWhenReady(marks, "download-2")).toBe(false);
  });

  it("take the mark back from the named files only, while every file is marked by default", () => {
    const marks = markFiles(createSendWhenReadyMarks(true), nameFiles(["Album/a.mp3"]), false);
    expect(isWaitingFileSentWhenReady(marks, "Album/a.mp3")).toBe(false);
    expect(isWaitingFileSentWhenReady(marks, "Album/b.mp3")).toBe(true);
  });

  it("keep no exception for a file marked as the default marks it", () => {
    const unmarked = markFiles(createSendWhenReadyMarks(true), nameFiles(["Album/a.mp3"]), false);
    const markedAgain = markFiles(unmarked, nameFiles(["Album/a.mp3"]), true);
    expect(markedAgain).toEqual(createSendWhenReadyMarks(true));
  });

  it("keep a file once, however often it is marked", () => {
    const once = markFiles(createSendWhenReadyMarks(false), nameFiles(["Album/a.mp3"]), true);
    const twice = markFiles(once, nameFiles(["Album/a.mp3", "Album/a.mp3"]), true);
    expect(twice.exceptions.relativePaths).toEqual(["Album/a.mp3"]);
  });
});

describe("moveMarkToFile", () => {
  const downloadedFile = { downloadId: "download-1", relativePath: "Album/a.mp3" };

  it("marks the file of a marked download", () => {
    const marks = markFiles(createSendWhenReadyMarks(false), nameFiles([], ["download-1"]), true);
    const movedMarks = moveMarkToFile(marks, downloadedFile);
    expect(isWaitingFileSentWhenReady(movedMarks, "Album/a.mp3")).toBe(true);
    expect(movedMarks.exceptions.downloadIds).toEqual([]);
  });

  it("leaves the file of a download whose mark was taken back unmarked", () => {
    const marks = markFiles(createSendWhenReadyMarks(true), nameFiles([], ["download-1"]), false);
    const movedMarks = moveMarkToFile(marks, downloadedFile);
    expect(isWaitingFileSentWhenReady(movedMarks, "Album/a.mp3")).toBe(false);
    expect(movedMarks.exceptions.downloadIds).toEqual([]);
  });

  it("drops what was kept of an earlier file of the same name", () => {
    const marks = markFiles(createSendWhenReadyMarks(false), nameFiles(["Album/a.mp3"]), true);
    const movedMarks = moveMarkToFile(marks, downloadedFile);
    expect(isWaitingFileSentWhenReady(movedMarks, "Album/a.mp3")).toBe(false);
  });
});

describe("keepMarksOf", () => {
  it("forgets the files that are gone, and keeps the others'", () => {
    const marks = markFiles(
      createSendWhenReadyMarks(false),
      nameFiles(["Album/a.mp3", "Album/gone.mp3"], ["download-1", "download-gone"]),
      true,
    );
    const keptMarks = keepMarksOf(marks, nameFiles(["Album/a.mp3", "Album/b.mp3"], ["download-1"]));
    expect(keptMarks.exceptions).toEqual(nameFiles(["Album/a.mp3"], ["download-1"]));
  });
});

describe("leaveMarkedFiles", () => {
  it("returns the marked files in their order", () => {
    const files = ["Album/a.mp3", "Album/b.mp3", "Album/c.mp3"].map((relativePath) => ({
      relativePath,
    }));
    const marks = markFiles(
      createSendWhenReadyMarks(false),
      nameFiles(["Album/c.mp3", "Album/a.mp3"]),
      true,
    );
    expect(leaveMarkedFiles(files, marks).map((file) => file.relativePath)).toEqual([
      "Album/a.mp3",
      "Album/c.mp3",
    ]);
  });
});

describe("listDownloadsToCome", () => {
  /** Makes a download as far as the listing reads it. */
  function makeDownload(id: string, form: Download["form"], state: Download["state"]): Download {
    // Only these fields are read here
    return { id, form, state } as Download;
  }

  it("lists the MP3 library's downloads that haven't ended, and the failed ones", () => {
    const downloads = [
      makeDownload("waiting", "sound", "waiting"),
      makeDownload("running", "sound", "fetching"),
      makeDownload("failed", "sound", "failed"),
      makeDownload("cancelled", "sound", "cancelled"),
    ];
    expect(listDownloadsToCome(downloads, []).map((download) => download.id)).toEqual([
      "waiting",
      "running",
      "failed",
    ]);
  });

  it("leaves out downloads that aren't for the MP3 library", () => {
    const downloads = [makeDownload("video", "video", "fetching")];
    expect(listDownloadsToCome(downloads, [])).toEqual([]);
  });

  it("lists a finished download until its file took its place", () => {
    const downloads = [makeDownload("finished", "sound", "finished")];
    expect(listDownloadsToCome(downloads, [])).toHaveLength(1);
    expect(
      listDownloadsToCome(downloads, [{ downloadId: "finished", relativePath: "Album/a.mp3" }]),
    ).toEqual([]);
  });
});
