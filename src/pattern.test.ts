import assert from "node:assert/strict";
import { mustHex, type PaletteColor } from "./color.js";
import { PixelMode, pixelateImageData, removeBackground, type Cell } from "./pattern.js";
import { gridStep, strokeCells } from "./render.js";

function bead(key: string, hex: string): PaletteColor {
  const color = mustHex(hex);
  return { key, hex: color, rgb: { r: parseInt(color.slice(1, 3), 16), g: parseInt(color.slice(3, 5), 16), b: parseInt(color.slice(5, 7), 16) } };
}

function image(width: number, height: number, paint: (x: number, y: number) => [number, number, number, number]) {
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

const palette = [bead("A01", "#FF0000"), bead("B01", "#0000FF"), bead("T1", "#FFFFFF")];

const solidRed = image(4, 4, () => [255, 0, 0, 255]);
const redResult = pixelateImageData(solidRed, 2, 0, PixelMode.Average, palette);
assert.equal(redResult.N, 2);
assert.equal(redResult.M, 2);
assert.equal(redResult.grid[0][0].key, "A01");

const half = image(2, 2, (x) => (x === 0 ? [255, 0, 0, 255] : [255, 255, 255, 255]));
const pinkPalette = [bead("RED", "#FF0000"), bead("PINK", "#FF8080")];
const dominant = pixelateImageData(half, 1, 0, PixelMode.Dominant, pinkPalette);
assert.equal(dominant.grid[0][0].key, "RED");
const average = pixelateImageData(half, 1, 0, PixelMode.Average, pinkPalette);
assert.equal(average.grid[0][0].key, "PINK");

const clear = image(2, 2, () => [0, 0, 0, 0]);
const external = pixelateImageData(clear, 1, 0, PixelMode.Dominant, palette);
assert.equal(external.grid[0][0].isExternal, true);

const similar = [bead("KEEP", "#C80000"), bead("DROP", "#C80300")];
const split = image(2, 2, (x, y) => (x === 0 && y === 0 ? [200, 3, 0, 255] : [200, 0, 0, 255]));
const merged = pixelateImageData(split, 2, 8, PixelMode.Dominant, similar);
assert.ok(merged.grid.flat().every((cell) => cell.key === "KEEP"));

const white = mustHex("#FFFFFF");
const red = mustHex("#FF0000");
const bordered: Cell[][] = [
  [
    { key: "T1", color: white },
    { key: "T1", color: white },
    { key: "T1", color: white },
  ],
  [
    { key: "T1", color: white },
    { key: "A01", color: red },
    { key: "T1", color: white },
  ],
  [
    { key: "T1", color: white },
    { key: "T1", color: white },
    { key: "T1", color: white },
  ],
];
const cleared = removeBackground(bordered);
if (!cleared.ok) throw new Error(cleared.reason);
assert.equal(cleared.ok, true);
assert.equal(cleared.grid[1][1].key, "A01");
assert.equal(cleared.grid[0][0].isExternal, true);
assert.equal(cleared.grid[1][0].isExternal, true);

assert.equal(gridStep(0), 1);
assert.equal(gridStep(-4), 1);
assert.equal(gridStep(""), 1);
assert.equal(gridStep("12"), 12);
assert.deepEqual(strokeCells({ row: 0, col: 0 }, { row: 0, col: 3 }), [
  { row: 0, col: 0 },
  { row: 0, col: 1 },
  { row: 0, col: 2 },
  { row: 0, col: 3 },
]);
assert.equal(strokeCells({ row: 0, col: 0 }, { row: 2, col: 2 }).length, 3);

console.log("pattern tests passed");
