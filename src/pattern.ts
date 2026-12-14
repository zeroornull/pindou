import { mustHex, type Hex, type PaletteColor, type Rgb } from "./color.js";

export const ERASE = "ERASE";

export type Cell = { key: string; color: Hex; isExternal?: boolean };

export const EXTERNAL_CELL: Cell = { key: ERASE, color: mustHex("#FFFFFF"), isExternal: true };

export const PixelMode = {
  Outline: "outline",
  Dominant: "dominant",
  Average: "average",
} as const;

export type PixelMode = (typeof PixelMode)[keyof typeof PixelMode];

export type Raster = { width: number; height: number; data: Uint8ClampedArray };

export type Pattern = { grid: Cell[][]; N: number; M: number };

export function colorDistance(a: Rgb, b: Rgb) {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

export function findClosestPaletteColor(rgb: Rgb, palette: PaletteColor[]): PaletteColor {
  if (!palette || palette.length === 0) {
    return { key: "ERR", hex: mustHex("#000000"), rgb: { r: 0, g: 0, b: 0 } };
  }
  let bestDistance = Infinity;
  let best = palette[0];
  for (const color of palette) {
    const distance = colorDistance(rgb, color.rgb);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = color;
    }
    if (distance === 0) break;
  }
  return best;
}

function sampleOutline(image: Raster, x: number, y: number, width: number, height: number): Rgb | null {
  const sampleCols = Math.min(width, 24);
  const sampleRows = Math.min(height, 24);
  const sampleCount = sampleCols * sampleRows;
  if (sampleCount === 1) {
    const index = (y * image.width + x) * 4;
    if (image.data[index + 3] < 128) return null;
    return {
      r: image.data[index],
      g: image.data[index + 1],
      b: image.data[index + 2],
    };
  }

  const sum = [0, 0, 0];
  const sumSq = [0, 0, 0];
  const opaqueIndexes = [];
  const binIndexes = [];
  const binCounts = new Uint16Array(9);
  for (let sy = 0; sy < sampleRows; sy++) {
    const py = y + Math.floor((sy + 0.5) * height / sampleRows);
    const binY = 3 * Math.floor((sy + 0.5) * 3 / sampleRows);
    for (let sx = 0; sx < sampleCols; sx++) {
      const px = x + Math.floor((sx + 0.5) * width / sampleCols);
      const index = (py * image.width + px) * 4;
      const bin = binY + Math.floor((sx + 0.5) * 3 / sampleCols);
      binCounts[bin]++;
      if (image.data[index + 3] < 128) continue;
      opaqueIndexes.push(index);
      binIndexes.push(bin);
      for (let channel = 0; channel < 3; channel++) {
        const value = image.data[index + channel];
        sum[channel] += value;
        sumSq[channel] += value * value;
      }
    }
  }

  const opaque = opaqueIndexes.length;
  if (opaque === 0 || opaque < sampleCount / 3) return null;
  const mean = sum.map((value) => value / opaque);
  const variance = sumSq.map((value, channel) => value / opaque - mean[channel] ** 2);
  const splitChannel = variance.indexOf(Math.max(...variance));
  if (variance[splitChannel] < 324) {
    return { r: mean[0], g: mean[1], b: mean[2] };
  }

  const lowSum = [0, 0, 0];
  const lowBins = new Uint16Array(9);
  const highBins = new Uint16Array(9);
  let lowCount = 0;
  for (let i = 0; i < opaque; i++) {
    const index = opaqueIndexes[i];
    const bin = binIndexes[i];
    if (image.data[index + splitChannel] < mean[splitChannel]) {
      lowCount++;
      lowBins[bin]++;
      for (let channel = 0; channel < 3; channel++) {
        lowSum[channel] += image.data[index + channel];
      }
    } else {
      highBins[bin]++;
    }
  }
  const highCount = opaque - lowCount;
  if (lowCount === 0 || highCount === 0) {
    return { r: mean[0], g: mean[1], b: mean[2] };
  }
  const lowMean = lowSum.map((value) => value / lowCount);
  const highMean = lowSum.map((value, channel) => (sum[channel] - value) / highCount);
  let preferLow = lowCount >= highCount;
  const minorityBins = preferLow ? highBins : lowBins;
  const onEdge = (bin: number) => binCounts[bin] > 0 && minorityBins[bin] >= 0.4 * binCounts[bin];
  if (
    onEdge(4) &&
    ((onEdge(3) && onEdge(5)) ||
      (onEdge(1) && onEdge(7)) ||
      (onEdge(0) && onEdge(8)) ||
      (onEdge(2) && onEdge(6)))
  ) {
    preferLow = !preferLow;
  }
  const luminanceGap =
    0.2126 * (highMean[0] - lowMean[0]) +
    0.7152 * (highMean[1] - lowMean[1]) +
    0.0722 * (highMean[2] - lowMean[2]);
  if (
    lowCount < highCount &&
    lowCount >= 0.09 * opaque &&
    luminanceGap >= 55 &&
    lowBins.some((count, bin) => binCounts[bin] > 0 && count >= 0.65 * binCounts[bin])
  ) {
    preferLow = true;
  }
  const chosen = preferLow ? lowMean : highMean;
  return { r: chosen[0], g: chosen[1], b: chosen[2] };
}

function sampleBlock(image: Raster, x: number, y: number, width: number, height: number, mode: PixelMode): Rgb | null {
  if (mode === PixelMode.Outline) return sampleOutline(image, x, y, width, height);
  let red = 0;
  let green = 0;
  let blue = 0;
  let count = 0;
  const buckets = new Map();
  let dominant = null;
  let dominantCount = 0;
  for (let py = y; py < y + height; py++) {
    for (let px = x; px < x + width; px++) {
      const index = (py * image.width + px) * 4;
      if (image.data[index + 3] < 128) continue;
      const r = image.data[index];
      const g = image.data[index + 1];
      const b = image.data[index + 2];
      count++;
      if (mode === PixelMode.Average) {
        red += r;
        green += g;
        blue += b;
      } else {
        const bucket = `${r},${g},${b}`;
        const next = (buckets.get(bucket) || 0) + 1;
        buckets.set(bucket, next);
        if (next > dominantCount) {
          dominantCount = next;
          dominant = { r, g, b };
        }
      }
    }
  }
  if (count === 0) return null;
  if (mode === PixelMode.Average) {
    return {
      r: Math.round(red / count),
      g: Math.round(green / count),
      b: Math.round(blue / count),
    };
  }
  return dominant;
}

function calculatePixelGrid(image: Raster, columns: number, rows: number, palette: PaletteColor[], mode: PixelMode, fallback: PaletteColor) {
  const grid = Array.from({ length: rows }, () =>
    Array.from({ length: columns }, () => ({ key: fallback.key, color: fallback.hex })),
  );
  const cellWidth = image.width / columns;
  const cellHeight = image.height / rows;
  const startOf = mode === PixelMode.Outline ? Math.round : Math.floor;
  const endOf = mode === PixelMode.Outline ? Math.round : Math.ceil;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const x =
        mode === PixelMode.Outline && columns > image.width
          ? Math.floor((col + 0.5) * cellWidth)
          : startOf(col * cellWidth);
      const y =
        mode === PixelMode.Outline && rows > image.height
          ? Math.floor((row + 0.5) * cellHeight)
          : startOf(row * cellHeight);
      const x2 = Math.min(image.width, endOf((col + 1) * cellWidth));
      const y2 = Math.min(image.height, endOf((row + 1) * cellHeight));
      const sample = sampleBlock(
        image,
        x,
        y,
        Math.max(1, x2 - x),
        Math.max(1, y2 - y),
        mode,
      );
      if (sample) {
        const closest = findClosestPaletteColor(sample, palette);
        grid[row][col] = { key: closest.key, color: closest.hex };
      } else {
        grid[row][col] = { ...EXTERNAL_CELL };
      }
    }
  }
  return grid;
}

function mergeSimilarColors(grid: Cell[][], palette: PaletteColor[], threshold: number) {
  const rows = grid.length;
  const columns = grid[0].length;
  const rgbByKey = new Map(palette.map((color) => [color.key, color.rgb]));
  const colorByKey = new Map(palette.map((color) => [color.key, color]));
  const counts: Record<string, number> = {};
  for (const cell of grid.flat()) {
    if (cell && cell.key && !cell.isExternal && cell.key !== ERASE) {
      counts[cell.key] = (counts[cell.key] || 0) + 1;
    }
  }
  const keys = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([key]) => key);
  const merged = grid.map((row) =>
    row.map((cell) => ({ ...cell, isExternal: Boolean(cell.isExternal) })),
  );
  const absorbed = new Set();
  for (let i = 0; i < keys.length; i++) {
    const keep = keys[i];
    if (absorbed.has(keep)) continue;
    const keepRgb = rgbByKey.get(keep);
    if (!keepRgb) continue;
    for (let j = i + 1; j < keys.length; j++) {
      const drop = keys[j];
      if (absorbed.has(drop)) continue;
      const dropRgb = rgbByKey.get(drop);
      if (!dropRgb) continue;
      if (colorDistance(keepRgb, dropRgb) >= threshold) continue;
      absorbed.add(drop);
      const replacement = colorByKey.get(keep);
      if (!replacement) continue;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          if (merged[row][col].key === drop) {
            merged[row][col] = { key: keep, color: replacement.hex, isExternal: false };
          }
        }
      }
    }
  }
  return merged;
}

export function pixelateImageData(image: Raster, columns: number, threshold: number, mode: PixelMode, palette: PaletteColor[]): Pattern {
  if (!palette.length) {
    throw new Error("当前可用颜色板为空（可能所有颜色都被排除了），无法处理图像。");
  }
  const rows = Math.max(1, Math.round(columns * (image.height / image.width)));
  const fallback =
    palette.find((color) => color.key === "T1") ||
    palette.find((color) => color.hex.toUpperCase() === "#FFFFFF") ||
    palette[0];
  const grid = calculatePixelGrid(image, columns, rows, palette, mode, fallback);
  return {
    grid: mergeSimilarColors(grid, palette, threshold),
    N: columns,
    M: rows,
  };
}

export function removeBackground(grid: Cell[][]): { ok: true; grid: Cell[][] } | { ok: false; reason: string } {
  const rows = grid.length;
  const columns = grid[0].length;
  const borderCounts = new Map<string, number>();
  const countBorder = (row: number, col: number) => {
    const cell = grid[row] && grid[row][col];
    if (cell && !cell.isExternal && cell.key !== ERASE) {
      borderCounts.set(cell.key, (borderCounts.get(cell.key) || 0) + 1);
    }
  };
  for (let col = 0; col < columns; col++) {
    countBorder(0, col);
    if (rows > 1) countBorder(rows - 1, col);
  }
  for (let row = 1; row < rows - 1; row++) {
    countBorder(row, 0);
    if (columns > 1) countBorder(row, columns - 1);
  }
  if (borderCounts.size === 0) {
    return { ok: false, reason: "边缘没有可识别的背景颜色。" };
  }
  let backgroundKey = "";
  let best = -1;
  for (const [key, count] of borderCounts) {
    if (count > best) {
      best = count;
      backgroundKey = key;
    }
  }
  const next = grid.map((row) => row.map((cell) => ({ ...cell })));
  const seen = Array.from({ length: rows }, () => Array(columns).fill(false));
  const stack: { row: number; col: number }[] = [];
  const push = (row: number, col: number) => {
    if (row < 0 || row >= rows || col < 0 || col >= columns || seen[row][col]) return;
    const cell = next[row][col];
    if (cell && !cell.isExternal && cell.key === backgroundKey) {
      seen[row][col] = true;
      stack.push({ row, col });
    }
  };
  for (let col = 0; col < columns; col++) {
    push(0, col);
    if (rows > 1) push(rows - 1, col);
  }
  for (let row = 1; row < rows - 1; row++) {
    push(row, 0);
    if (columns > 1) push(row, columns - 1);
  }
  if (stack.length === 0) {
    return { ok: false, reason: "未找到可去除的背景区域。" };
  }
  while (stack.length > 0) {
    const nextCell = stack.pop();
    if (!nextCell) break;
    const { row, col } = nextCell;
    next[row][col] = { ...EXTERNAL_CELL };
    push(row - 1, col);
    push(row + 1, col);
    push(row, col - 1);
    push(row, col + 1);
  }
  return { ok: true, grid: next };
}
