import raw from "./palette-data.json";
import { BRANDS, mustHex, type Brand, type CatalogColor, type Hex, type Rgb } from "./color.js";

export { BRANDS };

function isRgb(value: unknown): value is Rgb {
  return (
    typeof value === "object" &&
    value !== null &&
    "r" in value &&
    typeof value.r === "number" &&
    "g" in value &&
    typeof value.g === "number" &&
    "b" in value &&
    typeof value.b === "number"
  );
}

function codesOf(value: unknown): Record<Brand, string> | null {
  if (typeof value !== "object" || value === null) return null;
  const found = new Map<string, string>();
  for (const [name, entry] of Object.entries(value)) {
    if (typeof entry === "string") found.set(name, entry);
  }
  if (!BRANDS.every((brand) => found.has(brand))) return null;
  return {
    MARD: found.get("MARD") ?? "",
    COCO: found.get("COCO") ?? "",
    漫漫: found.get("漫漫") ?? "",
    盼盼: found.get("盼盼") ?? "",
    咪小窝: found.get("咪小窝") ?? "",
  };
}

function catalogColor(entry: unknown): CatalogColor {
  if (typeof entry !== "object" || entry === null) throw new Error("palette entry is not an object");
  if (!("hex" in entry) || typeof entry.hex !== "string") throw new Error("palette entry has no hex");
  if (!("rgb" in entry) || !isRgb(entry.rgb)) throw new Error("palette entry has no rgb");
  const codes = "codes" in entry ? codesOf(entry.codes) : null;
  if (!codes) throw new Error("palette entry has no codes");
  return { key: codes.MARD, hex: mustHex(entry.hex), rgb: entry.rgb, codes };
}

if (!Array.isArray(raw)) throw new Error("palette data is not a list");

export const COLORS: CatalogColor[] = raw.map(catalogColor);

const byHex = new Map(COLORS.map((color) => [color.hex, color]));

export function labelOf(hex: Hex, brand: Brand) {
  return byHex.get(hex)?.codes[brand] || "?";
}

function weighted(a: number[], b: number[]) {
  return 2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2;
}

type Ranked = { hex: Hex; rgb: number[] };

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
  const picked: Ranked[] = [];
  for (const anchor of anchors) {
    let best: Ranked | null = null;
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
    let best: Ranked | null = null;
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
    if (!best) break;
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

export function colorsFor(hexes: readonly Hex[], excluded: ReadonlySet<Hex>) {
  const allow = new Set(hexes);
  return COLORS.filter((color) => allow.has(color.hex) && !excluded.has(color.hex));
}

export function hueGroup(rgb: Rgb) {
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

export const HUE_GROUPS = ["全部", "红粉", "橙黄", "绿色", "蓝色", "紫色", "棕色", "黑白灰"] as const;
