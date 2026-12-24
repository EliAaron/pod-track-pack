// Renders an SVG into a Windows icon (.ico) holding 16 to 256 pixel sizes (PNG inside), using Electron's
// own browser engine, so no image package is needed. Windows picks the size for the screen's scaling.
// Usage (ELECTRON_RUN_AS_NODE unset): npx electron tools/icons/svg-to-ico.mjs build/icon.svg build/icon.ico
import { app, BrowserWindow } from "electron";
import { readFileSync, writeFileSync } from "node:fs";

const SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256];
const [svgPath, icoPath] = process.argv.slice(-2);

/** Draws the SVG at one size on a transparent canvas, and returns it as PNG bytes. */
async function renderPng(window, svgText, size) {
  const dataUrl = await window.webContents.executeJavaScript(`new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = ${size};
      canvas.getContext("2d").drawImage(image, 0, 0, ${size}, ${size});
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = reject;
    image.src = "data:image/svg+xml;base64," + ${JSON.stringify(Buffer.from(svgText).toString("base64"))};
  })`);
  return Buffer.from(dataUrl.split(",")[1], "base64");
}

/** An .ico file: a header, one directory entry per image, then the PNG images themselves. */
function buildIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const entries = pngs.map(({ size, png }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...pngs.map(({ png }) => png)]);
}

app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false });
  await window.loadURL("about:blank");
  const svgText = readFileSync(svgPath, "utf-8");
  const pngs = [];
  for (const size of SIZES) {
    pngs.push({ size, png: await renderPng(window, svgText, size) });
  }
  writeFileSync(icoPath, buildIco(pngs));
  console.log(`${icoPath}: ${SIZES.join(", ")} pixels`);
  app.quit();
});
