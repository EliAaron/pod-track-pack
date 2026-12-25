import { describe, expect, it } from "vitest";
import { createLinkedFileName, describeFileType } from "./linked-file-name";

/** Names a file whose server gives it no name, by its addresses and its type. */
const nameByAddresses = (addresses: string[], mediaType = "application/octet-stream") =>
  createLinkedFileName({ statedName: null, addresses, mediaType });

/** Names a file by the name its server gives it, and its type. */
const nameByServer = (statedName: string, mediaType = "application/octet-stream") =>
  createLinkedFileName({ statedName, addresses: ["https://example.com/other.bin"], mediaType });

describe("createLinkedFileName, by the server's name", () => {
  it("keeps the name", () => {
    expect(nameByServer("Setup-x64-1.96.2.exe")).toBe("Setup-x64-1.96.2.exe");
    expect(nameByServer("שלום עולם.pdf")).toBe("שלום עולם.pdf");
    expect(nameByServer("source-1.0.tar.gz")).toBe("source-1.0.tar.gz");
    expect(nameByServer("index.php", "application/zip")).toBe("index.php");
  });

  it("makes it a name Windows allows", () => {
    expect(nameByServer('What? "Yes": a/b.zip')).toBe("What 'Yes' a b.zip");
    expect(nameByServer("photo\u202Egpj.exe")).toBe("photogpj.exe");
    expect(nameByServer("NUL.zip")).toBe("_NUL.zip");
    expect(nameByServer("???.zip")).toBe("download.zip");
    expect(nameByServer(`${"long ".repeat(60)}name.zip`).length).toBeLessThanOrEqual(114);
  });

  it("adds the usual extension of the type where it has none", () => {
    expect(nameByServer("report", "application/pdf")).toBe("report.pdf");
    expect(nameByServer("App 1.2", "application/x-msdownload")).toBe("App 1.2.exe");
    expect(nameByServer("episode", "audio/mpeg")).toBe("episode.mp3");
    expect(nameByServer("something")).toBe("something");
    expect(nameByServer("something", "")).toBe("something");
  });
});

describe("createLinkedFileName, by the addresses", () => {
  it("takes the end of the address, without what follows it", () => {
    expect(nameByAddresses(["https://example.com/files/setup.exe?token=a/b.zip#part"])).toBe(
      "setup.exe",
    );
    expect(nameByAddresses(["https://example.com/My%20file%201.2.zip"])).toBe("My file 1.2.zip");
    expect(nameByAddresses(["https://example.com/%D7%A9%D7%9C%D7%95%D7%9D.pdf"])).toBe("שלום.pdf");
    expect(nameByAddresses(["https://example.com/שלום.pdf"])).toBe("שלום.pdf");
    expect(nameByAddresses(["https://example.com/100%.zip"])).toBe("100%.zip");
    expect(nameByAddresses(["https://example.com/..%2F..%5Cevil.exe"])).toBe("evil.exe");
  });

  it("prefers the address whose name has an extension", () => {
    const link = "https://example.com/setup.exe";
    expect(nameByAddresses(["https://files.example.com/a1b2c3", link])).toBe("setup.exe");
    expect(nameByAddresses(["https://files.example.com/setup-2.exe", link])).toBe("setup-2.exe");
    expect(
      nameByAddresses(["https://files.example.com/a1b2c3", "https://example.com/latest"]),
    ).toBe("a1b2c3");
  });

  it("doesn't take the extension of the program that gives the file for the file's", () => {
    const link = "https://example.com/download.php?id=3";
    expect(nameByAddresses([link], "application/pdf")).toBe("download.pdf");
    expect(nameByAddresses([link])).toBe("download");
    expect(nameByAddresses([link, "https://example.com/setup.exe"])).toBe("setup.exe");
    expect(nameByAddresses(["https://example.com/source/index.php"], "text/plain")).toBe(
      "index.php",
    );
  });

  it("keeps an extension the type doesn't agree with", () => {
    expect(nameByAddresses(["https://example.com/app.apk?x=1"], "application/zip")).toBe("app.apk");
  });

  it("has a name where the address has none", () => {
    expect(nameByAddresses(["https://example.com/"], "application/zip")).toBe("download.zip");
    expect(nameByAddresses(["https://example.com/files/"])).toBe("download");
  });
});

describe("describeFileType", () => {
  it("tells the type by the extension", () => {
    expect(describeFileType("setup.exe")).toBe("EXE");
    expect(describeFileType("source-1.0.tar.gz")).toBe("TAR.GZ");
    expect(describeFileType("README")).toBeNull();
  });
});
