import { describe, expect, it } from "vitest";
import { readLastPathPart, splitFileName } from "./file-name-parts";

describe("splitFileName", () => {
  it("splits a name at its extension", () => {
    expect(splitFileName("setup.exe")).toEqual({ stem: "setup", extension: ".exe" });
    expect(splitFileName("Setup-x64-1.96.2.EXE")).toEqual({
      stem: "Setup-x64-1.96.2",
      extension: ".EXE",
    });
    expect(splitFileName("שלום עולם.pdf")).toEqual({ stem: "שלום עולם", extension: ".pdf" });
    expect(splitFileName("files.7z")).toEqual({ stem: "files", extension: ".7z" });
  });

  it("keeps the two parts of a packed archive's extension together", () => {
    expect(splitFileName("source-1.0.tar.gz")).toEqual({
      stem: "source-1.0",
      extension: ".tar.gz",
    });
  });

  it("finds none where the name has none", () => {
    expect(splitFileName("README")).toEqual({ stem: "README", extension: "" });
    expect(splitFileName("App 1.2")).toEqual({ stem: "App 1.2", extension: "" });
    expect(splitFileName("Dr. Smith")).toEqual({ stem: "Dr. Smith", extension: "" });
    expect(splitFileName(".htaccess")).toEqual({ stem: ".htaccess", extension: "" });
    expect(splitFileName("")).toEqual({ stem: "", extension: "" });
  });
});

describe("readLastPathPart", () => {
  it("returns what follows the last slash, of either kind", () => {
    expect(readLastPathPart("/files/setup.exe")).toBe("setup.exe");
    expect(readLastPathPart("C:\\Files\\report.pdf")).toBe("report.pdf");
    expect(readLastPathPart(" report.pdf ")).toBe("report.pdf");
  });

  it("returns nothing where the path ends with a slash or is empty", () => {
    expect(readLastPathPart("/files/")).toBeNull();
    expect(readLastPathPart("")).toBeNull();
  });
});
