import { describe, expect, it } from "vitest";
import { areFoldersApart, isBelowFolder, isFolderOrBelow } from "./folder-relations";

describe("isBelowFolder", () => {
  it("is true for what lies in the folder, at any depth and in any letter case", () => {
    expect(isBelowFolder("F:\\Podcasts", "F:\\Podcasts\\Health")).toBe(true);
    expect(isBelowFolder("F:\\Podcasts", "f:\\podcasts\\Health\\2026")).toBe(true);
  });

  it("is false for the folder itself, the folders above it, and other folders", () => {
    expect(isBelowFolder("F:\\Podcasts", "F:\\Podcasts")).toBe(false);
    expect(isBelowFolder("F:\\Podcasts", "F:\\Podcasts\\")).toBe(false);
    expect(isBelowFolder("F:\\Podcasts", "F:\\")).toBe(false);
    expect(isBelowFolder("F:\\Podcasts", "F:\\Podcasts2")).toBe(false);
    expect(isBelowFolder("F:\\Podcasts", "G:\\Podcasts\\Health")).toBe(false);
  });
});

describe("isFolderOrBelow", () => {
  it("is true for the folder itself, however it is written, and for what lies in it", () => {
    expect(isFolderOrBelow("C:\\Music\\PodTrackPack", "c:\\music\\podtrackpack\\")).toBe(true);
    expect(isFolderOrBelow("C:\\Music\\PodTrackPack", "C:\\Music\\PodTrackPack\\Audio")).toBe(true);
  });

  it("is false for the folders above it and beside it", () => {
    expect(isFolderOrBelow("C:\\Music\\PodTrackPack", "C:\\Music")).toBe(false);
    expect(isFolderOrBelow("C:\\Music\\PodTrackPack", "C:\\Music\\PodTrackPack audio")).toBe(false);
  });
});

describe("areFoldersApart", () => {
  it("is true for folders that have nothing to do with each other", () => {
    expect(areFoldersApart("F:\\Podcasts", "C:\\Users\\me\\Music\\PodTrackPack")).toBe(true);
    expect(areFoldersApart("C:\\Trial\\Player", "C:\\Trial\\Waiting")).toBe(true);
    expect(areFoldersApart("C:\\Trial\\Player", "C:\\Trial\\Player2")).toBe(true);
  });

  it("is false for the same folder, however it is written", () => {
    expect(areFoldersApart("C:\\Trial\\Player", "C:\\Trial\\Player")).toBe(false);
    expect(areFoldersApart("C:\\Trial\\Player", "c:\\trial\\player\\")).toBe(false);
  });

  it("is false when one lies inside the other, either way round", () => {
    expect(areFoldersApart("C:\\Music", "C:\\Music\\PodTrackPack")).toBe(false);
    expect(areFoldersApart("C:\\Music\\PodTrackPack\\Player", "C:\\Music\\PodTrackPack")).toBe(
      false,
    );
    expect(areFoldersApart("F:\\", "F:\\Podcasts")).toBe(false);
  });
});
