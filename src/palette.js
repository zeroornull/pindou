import raw from "./palette-data.json";

export const BRANDS = ["MARD", "COCO", "漫漫", "盼盼", "咪小窝"];

export const COLORS = raw.map((color) => ({
  key: color.codes.MARD,
  hex: color.hex.toUpperCase(),
  rgb: color.rgb,
  codes: color.codes,
}));

const byHex = new Map(COLORS.map((color) => [color.hex, color]));

export function labelOf(hex, brand) {
  return byHex.get(String(hex).toUpperCase())?.codes[brand] || "?";
}

function weighted(a, b) {
  return 2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2;
}

function rankedHexes() {
  const anchors = [
    [0, 0, 0],
    [255, 255, 255],
    [125, 125, 125],
    [215, 215, 215],
    [250, 215, 180],
    [115, 75, 45],
    [230, 40, 50],
    [245, 130, 180],
    [255, 150, 30],
    [250, 230, 50],
    [55, 150, 70],
    [40, 195, 185],
    [50, 120, 215],
    [125, 70, 180],
  ];
  const remaining = new Set(
    COLORS.map((color) => ({ hex: color.hex, rgb: [color.rgb.r, color.rgb.g, color.rgb.b] })),
  );
  const picked = [];
  for (const anchor of anchors) {
    let best = null;
    let bestDistance = Infinity;
    for (const item of remaining) {
      const distance = weighted(item.rgb, anchor);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = item;
      }
    }
    if (!best) break;
    picked.push(best);
    remaining.delete(best);
  }
  while (remaining.size) {
    let best = null;
    let bestDistance = -1;
    for (const item of remaining) {
      let nearest = Infinity;
      for (const chosen of picked) {
        nearest = Math.min(nearest, weighted(item.rgb, chosen.rgb));
      }
      if (nearest > bestDistance) {
        bestDistance = nearest;
        best = item;
      }
    }
    picked.push(best);
    remaining.delete(best);
  }
  return picked.map((item) => item.hex);
}

const ALL = COLORS.map((color) => color.hex);
const BASE = COLORS.filter((color) => /^[A-HM]\d+$/.test(color.codes.MARD)).map((color) => color.hex);
const RANKED = rankedHexes();

export const TIERS = [291, 221, 144, 120, 96, 72, 48, 24].map((size) => ({
  size,
  hexes: size === 291 ? ALL : size === 221 ? BASE : RANKED.slice(0, size),
  description:
    size === 291 ? "完整参考色卡" : size === 221 ? "MARD 基础 A–H、M 系列" : "均衡精选，不是品牌官方套装",
}));

export function colorsFor(hexes, excluded) {
  const allow = new Set(hexes);
  return COLORS.filter((color) => allow.has(color.hex) && !excluded.has(color.hex));
}

export function hueGroup(rgb) {
  const max = Math.max(rgb.r, rgb.g, rgb.b);
  const min = Math.min(rgb.r, rgb.g, rgb.b);
  const light = (max + min) / 2;
  const delta = max - min;
  if (delta < 22 || light < 32 || light > 236) return "黑白灰";
  let hue = 0;
  if (max === rgb.r) hue = ((rgb.g - rgb.b) / delta) % 6;
  else if (max === rgb.g) hue = (rgb.b - rgb.r) / delta + 2;
  else hue = (rgb.r - rgb.g) / delta + 4;
  hue *= 60;
  if (hue < 0) hue += 360;
  const saturation = delta / (255 - Math.abs(2 * light - 255) || 1);
  if (hue < 45 && saturation < 0.55 && light < 170) return "棕色";
  if (hue < 18 || hue >= 332) return "红粉";
  if (hue < 70) return "橙黄";
  if (hue < 165) return "绿色";
  if (hue < 255) return "蓝色";
  return "紫色";
}

export const HUE_GROUPS = ["全部", "红粉", "橙黄", "绿色", "蓝色", "紫色", "棕色", "黑白灰"];
