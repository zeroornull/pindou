import assert from "node:assert/strict";
import { PixelMode, pixelateImageData, removeBackground } from "./pattern.js";

function image(width, height, paint) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = paint(x, y);
      const index = (y * width + x) * 4;
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      data[index + 3] = a;
    }
  }
  return { width, height, data };
}

const palette = [
  { key: "A01", hex: "#FF0000", rgb: { r: 255, g: 0, b: 0 } },
  { key: "B01", hex: "#0000FF", rgb: { r: 0, g: 0, b: 255 } },
  { key: "T1", hex: "#FFFFFF", rgb: { r: 255, g: 255, b: 255 } },
];

const solidRed = image(4, 4, () => [255, 0, 0, 255]);
const redResult = pixelateImageData(solidRed, 2, 0, PixelMode.Average, palette);
assert.equal(redResult.N, 2);
assert.equal(redResult.M, 2);
assert.equal(redResult.grid[0][0].key, "A01");

const half = image(2, 2, (x) => (x === 0 ? [255, 0, 0, 255] : [255, 255, 255, 255]));
const pinkPalette = [
  { key: "RED", hex: "#FF0000", rgb: { r: 255, g: 0, b: 0 } },
  { key: "PINK", hex: "#FF8080", rgb: { r: 255, g: 128, b: 128 } },
];
const dominant = pixelateImageData(half, 1, 0, PixelMode.Dominant, pinkPalette);
assert.equal(dominant.grid[0][0].key, "RED");
const average = pixelateImageData(half, 1, 0, PixelMode.Average, pinkPalette);
assert.equal(average.grid[0][0].key, "PINK");

const clear = image(2, 2, () => [0, 0, 0, 0]);
const external = pixelateImageData(clear, 1, 0, PixelMode.Dominant, palette);
assert.equal(external.grid[0][0].isExternal, true);

const similar = [
  { key: "KEEP", hex: "#C80000", rgb: { r: 200, g: 0, b: 0 } },
  { key: "DROP", hex: "#C80300", rgb: { r: 200, g: 3, b: 0 } },
];
const split = image(2, 2, (x, y) => (x === 0 && y === 0 ? [200, 3, 0, 255] : [200, 0, 0, 255]));
const merged = pixelateImageData(split, 2, 8, PixelMode.Dominant, similar);
assert.ok(merged.grid.flat().every((cell) => cell.key === "KEEP"));

const bordered = [
  [
    { key: "T1", color: "#FFFFFF" },
    { key: "T1", color: "#FFFFFF" },
    { key: "T1", color: "#FFFFFF" },
  ],
  [
    { key: "T1", color: "#FFFFFF" },
    { key: "A01", color: "#FF0000" },
    { key: "T1", color: "#FFFFFF" },
  ],
  [
    { key: "T1", color: "#FFFFFF" },
    { key: "T1", color: "#FFFFFF" },
    { key: "T1", color: "#FFFFFF" },
  ],
];
const cleared = removeBackground(bordered);
assert.equal(cleared.ok, true);
assert.equal(cleared.grid[1][1].key, "A01");
assert.equal(cleared.grid[0][0].isExternal, true);
assert.equal(cleared.grid[1][0].isExternal, true);

console.log("pattern tests passed");
