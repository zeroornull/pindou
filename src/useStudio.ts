import { useCallback, useEffect, useMemo, useState } from "react";
import { parseHex, type Brand, type CatalogColor, type Hex, type Rgb } from "./color.js";
import { EXAMPLES } from "./examples.js";
import { assistantText, completionsUrl, extractImage, modelReady, type ModelConfig } from "./model.js";
import { BRANDS, COLORS, TIERS, colorsFor, labelOf } from "./palette.js";
import { EXTERNAL_CELL, findClosestPaletteColor, pixelateImageData, removeBackground, type Cell, type Pattern, type PixelMode } from "./pattern.js";
import { downloadBlob, gridToCsv, parseHexCsv, renderPattern, tally, type GridPoint } from "./render.js";

const KEYS = {
  library: "pingdou-library",
  model: "pingdou-model",
  excluded: "pingdou-excluded",
  feedback: "pingdou-feedback",
};

const DEFAULT_PROMPT = "图片修改为：白底，轮廓清楚，少一点渐变。pixel art, clean outlines, flat colors, white background";

type LibraryItem = { id: string; kind: "upload" | "export"; name: string; at: number; thumb?: string };
type FeedbackNote = { id: string; message: string; at: number };
type Source = { image: ImageData | null; url: string; name: string };
type Tool = "paint" | "erase" | "region";
type Preset = { columns: number; threshold: number; mode: PixelMode };
type Page = "studio" | "account";

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStored(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

function context2d(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");
  return ctx;
}

function thumbFromCanvas(source: HTMLCanvasElement) {
  const max = 96;
  const scale = Math.min(1, max / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  context2d(canvas).drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.72);
}

function thumbFromImage(image: ImageData) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  context2d(canvas).putImageData(image, 0, 0);
  return thumbFromCanvas(canvas);
}

function rgbOf(hex: Hex): Rgb {
  const value = parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function recolor(grid: Cell[][], active: CatalogColor[]) {
  return grid.map((row) =>
    row.map((cell) => {
      if (!cell || cell.isExternal) return cell;
      const closest = findClosestPaletteColor(rgbOf(cell.color), active);
      return { key: closest.key, color: closest.hex };
    }),
  );
}

function libraryFrom(value: unknown): LibraryItem[] {
  if (!Array.isArray(value)) return [];
  const items: LibraryItem[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    if (!("id" in item) || typeof item.id !== "string") continue;
    if (!("kind" in item) || (item.kind !== "upload" && item.kind !== "export")) continue;
    if (!("name" in item) || typeof item.name !== "string") continue;
    if (!("at" in item) || typeof item.at !== "number") continue;
    const thumb = "thumb" in item && typeof item.thumb === "string" ? item.thumb : undefined;
    items.push({ id: item.id, kind: item.kind, name: item.name, at: item.at, thumb });
  }
  return items;
}

function modelFrom(value: unknown): ModelConfig {
  if (typeof value !== "object" || value === null) return { baseUrl: "", apiKey: "", model: "" };
  return {
    baseUrl: "baseUrl" in value && typeof value.baseUrl === "string" ? value.baseUrl : "",
    apiKey: "apiKey" in value && typeof value.apiKey === "string" ? value.apiKey : "",
    model: "model" in value && typeof value.model === "string" ? value.model : "",
  };
}

function feedbackFrom(value: unknown): FeedbackNote[] {
  if (!Array.isArray(value)) return [];
  const notes: FeedbackNote[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    if (!("id" in item) || typeof item.id !== "string") continue;
    if (!("message" in item) || typeof item.message !== "string") continue;
    if (!("at" in item) || typeof item.at !== "number") continue;
    notes.push({ id: item.id, message: item.message, at: item.at });
  }
  return notes;
}

function hexList(value: unknown) {
  const hexes: Hex[] = [];
  if (!Array.isArray(value)) return hexes;
  for (const item of value) {
    if (typeof item !== "string") continue;
    const hex = parseHex(item);
    if (hex) hexes.push(hex);
  }
  return hexes;
}

function loadImage(src: string) {
  return new Promise<{ image: ImageData; url: string }>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const scale = Math.min(1, 720 / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = context2d(canvas);
      ctx.drawImage(img, 0, 0, width, height);
      resolve({ image: ctx.getImageData(0, 0, width, height), url: canvas.toDataURL("image/png") });
    };
    img.onerror = () => reject(new Error("无法读取图片。"));
    img.src = src;
  });
}

export function useStudio() {
  const [library, setLibrary] = useState<LibraryItem[]>(() => libraryFrom(readJson(KEYS.library)));
  const [modelConfig, setModelConfig] = useState<ModelConfig>(() => modelFrom(readJson(KEYS.model)));
  const [feedback, setFeedback] = useState<FeedbackNote[]>(() => feedbackFrom(readJson(KEYS.feedback)));
  const [page, setPage] = useState<Page>("studio");
  const [modelOpen, setModelOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState<Source | null>(null);
  const [columns, setColumns] = useState(32);
  const [threshold, setThreshold] = useState(8);
  const [mode, setMode] = useState<PixelMode>("dominant");
  const [brand, setBrand] = useState<Brand>(BRANDS[0]);
  const [tierSize, setTierSizeState] = useState(291);
  const [excluded, setExcluded] = useState<Set<Hex>>(() => new Set(hexList(readJson(KEYS.excluded))));
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const [manual, setManual] = useState(false);
  const [tool, setTool] = useState<Tool>("paint");
  const [selectedHex, setSelectedHex] = useState<Hex>(COLORS[0].hex);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    try {
      writeStored(KEYS.library, library);
    } catch {
      const slim = library.map(({ thumb, ...item }) => item);
      try {
        writeStored(KEYS.library, slim);
      } catch {
        return;
      }
      if (library.some((item) => item.thumb)) setLibrary(slim);
    }
  }, [library]);
  useEffect(() => {
    try {
      writeStored(KEYS.model, modelConfig);
    } catch {
      return;
    }
  }, [modelConfig]);
  useEffect(() => {
    try {
      writeStored(KEYS.excluded, [...excluded]);
    } catch {
      return;
    }
  }, [excluded]);
  useEffect(() => {
    try {
      writeStored(KEYS.feedback, feedback);
    } catch {
      return;
    }
  }, [feedback]);

  const tier = TIERS.find((item) => item.size === tierSize) || TIERS[0];
  const palette = useMemo(() => colorsFor(tier.hexes, excluded), [tier, excluded]);
  const stats = pattern ? tally(pattern.grid) : null;

  const label = useCallback((cell: Cell) => labelOf(cell.color, brand), [brand]);

  const rebuild = useCallback(
    (image: ImageData, overrides: { columns?: number; threshold?: number; mode?: PixelMode; palette?: CatalogColor[] } = {}) => {
      const nextColumns = Math.min(300, Math.max(10, overrides.columns ?? columns));
      const nextThreshold = Math.min(100, Math.max(0, overrides.threshold ?? threshold));
      const nextMode = overrides.mode ?? mode;
      const active = overrides.palette || palette;
      if (!active.length) {
        setNotice("当前可用颜色板为空。请恢复部分颜色。");
        return null;
      }
      const result = pixelateImageData(image, nextColumns, nextThreshold, nextMode, active);
      setPattern(result);
      setNotice("");
      return result;
    },
    [columns, mode, palette, threshold],
  );

  function remember(kind: LibraryItem["kind"], name: string, thumb: string) {
    setLibrary((list) =>
      [{ id: crypto.randomUUID(), kind, name, at: Date.now(), thumb }, ...list].slice(0, 48),
    );
  }

  function adopt(image: ImageData, url: string, name: string, preset: Preset | null, recordUpload: boolean) {
    setSource({ image, url, name });
    if (preset) {
      setColumns(preset.columns);
      setThreshold(preset.threshold);
      setMode(preset.mode);
    }
    setManual(false);
    setPage("studio");
    rebuild(image, preset || {});
    if (recordUpload) remember("upload", name, thumbFromImage(image));
  }

  async function openFile(file: File) {
    if (file.name.toLowerCase().endsWith(".csv")) {
      const text = await file.text();
      const grid = parseHexCsv(text);
      if (!grid) {
        setNotice("CSV 需要是十六进制颜色表。");
        return;
      }
      const mapped = grid.map((row) =>
        row.map((cell) => {
          if (cell.isExternal) return cell;
          const known = COLORS.find((color) => color.hex === cell.color);
          return known ? { key: known.key, color: known.hex } : cell;
        }),
      );
      setSource({ image: null, url: "", name: file.name });
      setPattern({ grid: mapped, N: mapped[0].length, M: mapped.length });
      setNotice("已导入 CSV。");
      return;
    }
    const url = URL.createObjectURL(file);
    const loaded = await loadImage(url).finally(() => URL.revokeObjectURL(url));
    adopt(loaded.image, loaded.url, file.name, null, true);
  }

  function openExample(example: (typeof EXAMPLES)[number]) {
    const made = example.make();
    adopt(made.image, made.url, example.name, {
      columns: example.columns,
      threshold: example.threshold,
      mode: example.mode,
    }, false);
  }

  function applySettings() {
    if (!source?.image) {
      setNotice("请先放上一张图。");
      return;
    }
    const result = rebuild(source.image);
    setManual(false);
    if (result) setNotice("修改格数、颜色合并或处理模式会重新生成图纸，覆盖手动改动。");
  }

  function clearBackground() {
    if (!pattern) {
      setNotice("请先生成图纸后再使用一键去背景。");
      return;
    }
    const result = removeBackground(pattern.grid);
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setPattern({ ...pattern, grid: result.grid });
    setNotice("");
  }

  function editCells(cells: GridPoint[]) {
    if (!manual || !cells.length) return;
    const erasing = tool === "erase";
    const color = palette.find((item) => item.hex === selectedHex);
    if (!erasing && !color) return;
    const bead = color;
    setPattern((current) => {
      if (!current) return current;
      const grid = current.grid.map((line) => line.map((cell) => ({ ...cell })));
      for (const { row, col } of cells) {
        if (!grid[row]?.[col]) continue;
        grid[row][col] = erasing || !bead ? { ...EXTERNAL_CELL } : { key: bead.key, color: bead.hex };
      }
      return { ...current, grid };
    });
  }

  function eraseRect(r1: number, c1: number, r2: number, c2: number) {
    if (!pattern) return;
    const grid = pattern.grid.map((line) => line.map((cell) => ({ ...cell })));
    for (let row = Math.min(r1, r2); row <= Math.max(r1, r2); row++) {
      for (let col = Math.min(c1, c2); col <= Math.max(c1, c2); col++) {
        if (grid[row]?.[col]) grid[row][col] = { ...EXTERNAL_CELL };
      }
    }
    setPattern({ ...pattern, grid });
  }

  function replaceColor(fromHex: Hex) {
    const target = palette.find((item) => item.hex === selectedHex);
    if (!pattern || !target) return;
    const grid = pattern.grid.map((line) =>
      line.map((cell) =>
        cell.color === fromHex ? { key: target.key, color: target.hex } : { ...cell },
      ),
    );
    setPattern({ ...pattern, grid });
  }

  function toggleExcluded(hex: Hex) {
    const next = new Set(excluded);
    if (next.has(hex)) next.delete(hex);
    else next.add(hex);
    setExcluded(next);
    if (next.has(selectedHex)) {
      const active = colorsFor(tier.hexes, next);
      if (active[0]) setSelectedHex(active[0].hex);
    }
  }

  function applyPalette(active: CatalogColor[], done: string) {
    if (!active.length) {
      setNotice("当前可用颜色板为空。请恢复部分颜色。");
      return;
    }
    if (!active.some((color) => color.hex === selectedHex) && active[0]) setSelectedHex(active[0].hex);
    if (pattern) {
      setPattern({ ...pattern, grid: recolor(pattern.grid, active) });
      setNotice(done);
      return;
    }
    if (source?.image) {
      const result = rebuild(source.image, { palette: active });
      if (result) setNotice(done);
    }
  }

  function setTierSize(size: number) {
    const next = TIERS.find((item) => item.size === size) || TIERS[0];
    setTierSizeState(next.size);
    if (!source?.image && !pattern) return;
    applyPalette(colorsFor(next.hexes, excluded), "图纸已按这个色数更新。");
  }

  function exportPalette() {
    const selectedHexValues = palette.map((color) => color.hex);
    downloadBlob(
      "palette.json",
      new Blob([JSON.stringify({ selectedHexValues }, null, 2)], { type: "application/json" }),
    );
  }

  async function importPalette(file: File) {
    const data: unknown = JSON.parse(await file.text());
    if (typeof data !== "object" || data === null || !("selectedHexValues" in data) || !Array.isArray(data.selectedHexValues)) {
      setNotice("文件必须包含 selectedHexValues 数组。");
      return;
    }
    const allow = new Set<string>();
    for (const hex of data.selectedHexValues) {
      if (typeof hex === "string") allow.add(hex.toUpperCase());
    }
    const next = new Set(COLORS.filter((color) => !allow.has(color.hex)).map((color) => color.hex));
    const full = TIERS.find((item) => item.size === 291) || TIERS[0];
    setTierSizeState(291);
    setExcluded(next);
    applyPalette(colorsFor(full.hexes, next), "色板已导入。");
  }

  function download(settings: {
    showGrid: boolean;
    gridInterval: number;
    showCoordinates: boolean;
    showCellNumbers: boolean;
    includeStats: boolean;
    exportCsv: boolean;
    gridLineColor: string;
  }) {
    if (!pattern) return;
    const canvas = document.createElement("canvas");
    renderPattern(canvas, pattern.grid, pattern, {
      ...settings,
      cell: settings.showCellNumbers ? 28 : 16,
      gutter: 0,
      paper: "#f7f3ea",
      label,
    });
    const name = (source?.name || "拼豆图纸").replace(/\.[^.]+$/, "");
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(`${name}.png`, blob);
    });
    if (settings.exportCsv) {
      downloadBlob(
        `${name}.csv`,
        new Blob([gridToCsv(pattern.grid, (cell) => cell.color)], { type: "text/csv" }),
      );
    }
    remember("export", name, thumbFromCanvas(canvas));
    setDownloadOpen(false);
  }

  function saveModel(config: ModelConfig) {
    setModelConfig({ baseUrl: config.baseUrl.trim(), apiKey: config.apiKey.trim(), model: config.model.trim() });
    setModelOpen(false);
    setNotice("模型设置已保存。");
  }

  async function optimize(prompt: string) {
    if (!source?.image) {
      setNotice("请先上传图片。");
      return;
    }
    if (!modelReady(modelConfig)) {
      setModelOpen(true);
      setNotice("请先填写接口地址、API Key 和模型名称。");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(completionsUrl(modelConfig.baseUrl), {
        method: "POST",
        headers: { Authorization: `Bearer ${modelConfig.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: modelConfig.model,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt.trim() || DEFAULT_PROMPT },
                { type: "image_url", image_url: { url: source.url } },
              ],
            },
          ],
        }),
      });
      if (!response.ok) {
        setNotice(`模型接口返回 ${response.status}，图片没有改动。`);
        return;
      }
      const body = await response.json();
      const url = extractImage(body);
      if (!url) {
        setNotice(assistantText(body) || "模型没有返回图片。");
        return;
      }
      const loaded = await loadImage(url);
      adopt(loaded.image, loaded.url, source.name, null, false);
      setAiOpen(false);
      setNotice("已用模型返回的图替换原图。");
    } catch (error) {
      setNotice(`AI 优化失败：${error instanceof Error ? error.message : "请求失败"}`);
    } finally {
      setBusy(false);
    }
  }

  function submitFeedback(message: string) {
    const text = message.trim();
    if (!text) {
      setNotice("请填写反馈内容。");
      return false;
    }
    setFeedback((list) => [{ id: crypto.randomUUID(), message: text.slice(0, 2000), at: Date.now() }, ...list]);
    setFeedbackOpen(false);
    setNotice("反馈已收到。");
    return true;
  }

  return {
    library,
    modelConfig,
    feedback,
    page,
    setPage,
    modelOpen,
    setModelOpen,
    helpOpen,
    setHelpOpen,
    feedbackOpen,
    setFeedbackOpen,
    downloadOpen,
    setDownloadOpen,
    aiOpen,
    setAiOpen,
    paletteOpen,
    setPaletteOpen,
    notice,
    setNotice,
    busy,
    source,
    columns,
    setColumns,
    threshold,
    setThreshold,
    mode,
    setMode,
    brand,
    setBrand,
    tierSize,
    setTierSize,
    tier,
    palette,
    excluded,
    pattern,
    stats,
    manual,
    setManual,
    tool,
    setTool,
    selectedHex,
    setSelectedHex,
    zoom,
    setZoom,
    label,
    examples: EXAMPLES,
    openFile,
    openExample,
    applySettings,
    clearBackground,
    editCells,
    eraseRect,
    replaceColor,
    toggleExcluded,
    exportPalette,
    importPalette,
    download,
    saveModel,
    optimize,
    submitFeedback,
    reset() {
      setSource(null);
      setPattern(null);
      setManual(false);
      setNotice("");
      setPage("studio");
    },
  };
}
