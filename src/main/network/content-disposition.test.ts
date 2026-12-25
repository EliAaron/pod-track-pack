import { describe, expect, it } from "vitest";
import { readContentDisposition } from "./content-disposition";

const readFileName = (header: string) => readContentDisposition(header).fileName;

describe("readContentDisposition", () => {
  it("reads a name with and without quotes", () => {
    expect(readFileName('attachment; filename="My file 1.2.zip"')).toBe("My file 1.2.zip");
    expect(readFileName("attachment; filename=setup.exe")).toBe("setup.exe");
    expect(readFileName("attachment;filename=My file.zip ; size=5")).toBe("My file.zip");
    expect(readFileName("ATTACHMENT; FileName = report.pdf")).toBe("report.pdf");
  });

  it("reads a name with semicolons, quotes, or a missing quote in it", () => {
    expect(readFileName('attachment; filename="a;b.zip"; size=5')).toBe("a;b.zip");
    expect(readFileName('attachment; filename="the \\"best\\".zip"')).toBe('the "best".zip');
    expect(readFileName('attachment; filename="broken.zip')).toBe("broken.zip");
  });

  it("prefers the name that states its encoding", () => {
    expect(
      readFileName(
        "attachment; filename=\"____.zip\"; filename*=UTF-8''%D7%A9%D7%9C%D7%95%D7%9D.zip",
      ),
    ).toBe("שלום.zip");
    expect(readFileName("attachment; filename*=iso-8859-1'en'caf%E9.zip")).toBe("café.zip");
    expect(readFileName("attachment; filename*=windows-1255''%F9%EC%E5%ED.zip")).toBe("שלום.zip");
  });

  it("falls back to the plain name where the encoded one can't be read", () => {
    expect(readFileName("attachment; filename=plain.zip; filename*=no-such''%E9.zip")).toBe(
      "plain.zip",
    );
    expect(readFileName("attachment; filename=plain.zip; filename*=UTF-8''%E9.zip")).toBe(
      "plain.zip",
    );
  });

  it("reads a Hebrew name written plainly or as in an address", () => {
    expect(readFileName('attachment; filename="שלום עולם.pdf"')).toBe("שלום עולם.pdf");
    expect(readFileName('attachment; filename="%D7%A9%D7%9C%D7%95%D7%9D.pdf"')).toBe("שלום.pdf");
    expect(readFileName('attachment; filename="100% sure.pdf"')).toBe("100% sure.pdf");
  });

  it("leaves out the folders before a name", () => {
    expect(readFileName('attachment; filename="../../evil.exe"')).toBe("evil.exe");
    expect(readFileName('attachment; filename="C:\\Files\\report.pdf"')).toBe("report.pdf");
    expect(readFileName("attachment; filename*=UTF-8''..%2F..%5Cevil.exe")).toBe("evil.exe");
  });

  it("tells a header without a name", () => {
    expect(readFileName("attachment")).toBeNull();
    expect(readFileName('attachment; filename=""')).toBeNull();
    expect(readContentDisposition(null)).toEqual({ isAttachment: false, fileName: null });
  });

  it("tells what is meant to be saved from what is meant to be shown", () => {
    expect(readContentDisposition("attachment; filename=a.html").isAttachment).toBe(true);
    expect(readContentDisposition("inline; filename=a.html").isAttachment).toBe(false);
    expect(readFileName("inline; filename=a.html")).toBe("a.html");
  });
});
