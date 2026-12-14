export type Rgb = { r: number; g: number; b: number };

declare const hexBrand: unique symbol;

export type Hex = string & { readonly [hexBrand]: "Hex" };

const HEX = /^#[0-9A-F]{6}$/;

export function isHex(value: string): value is Hex {
  return HEX.test(value);
}

export function parseHex(value: string): Hex | null {
  const trimmed = value.trim();
  const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  const normalized = withHash.toUpperCase();
  return isHex(normalized) ? normalized : null;
}

export function mustHex(value: string): Hex {
  const parsed = parseHex(value);
  if (!parsed) throw new Error(`not a hex color: ${value}`);
  return parsed;
}

export const BRANDS = ["MARD", "COCO", "漫漫", "盼盼", "咪小窝"] as const;

export type Brand = (typeof BRANDS)[number];

export type PaletteColor = { key: string; hex: Hex; rgb: Rgb };

export type CatalogColor = PaletteColor & { codes: Record<Brand, string> };
