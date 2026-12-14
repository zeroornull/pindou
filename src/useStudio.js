import { useCallback, useEffect, useMemo, useState } from "react";
import { EXAMPLES } from "./examples.js";
import { assistantText, completionsUrl, extractImage, modelReady } from "./model.js";
import { BRANDS, COLORS, TIERS, colorsFor, labelOf } from "./palette.js";
import { EXTERNAL_CELL, pixelateImageData } from "./pattern.js";
import { removeBackground } from "./pattern.js";
import { downloadBlob, gridToCsv, parseHexCsv, renderPattern, tally } from "./render.js";

const KEYS = {
  library: "pingdou-library",
  model: "pingdou-model",
  excluded: "pingdou-excluded",
  feedback: "pingdou-feedback",
};

const DEFAULT_PROMPT = "图片修改为：白底，轮廓清楚，少一点渐变。pixel art, clean outlines, flat colors, white background";

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const scale = Math.min(1, 720 / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
      resolve({ image: ctx.getImageData(0, 0, width, height), url: canvas.toDataURL("image/png") });
    };
    img.onerror = () => reject(new Error("无法读取图片。"));
    img.src = src;
  });
}

export function useStudio() {
  const [library, setLibrary] = useState(() => read(KEYS.library, []));
  const [modelConfig, setModelConfig] = useState(() => read(KEYS.model, { baseUrl: "", apiKey: "", model: "" }));
  const [feedback, setFeedback] = useState(() => read(KEYS.feedback, []));
  const [page, setPage] = useState("studio");
  const [modelOpen, setModelOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState(null);
  const [columns, setColumns] = useState(32);
  const [threshold, setThreshold] = useState(8);
  const [mode, setMode] = useState("dominant");
  const [brand, setBrand] = useState(BRANDS[0]);
  const [tierSize, setTierSize] = useState(291);
  const [excluded, setExcluded] = useState(() => new Set(read(KEYS.excluded, [])));
  const [pattern, setPattern] = useState(null);
  const [manual, setManual] = useState(false);
  const [tool, setTool] = useState("paint");
  const [selectedHex, setSelectedHex] = useState(COLORS[0].hex);
  const [zoom, setZoom] = useState(1);

  useEffect(() => localStorage.setItem(KEYS.library, JSON.stringify(library)), [library]);
  useEffect(() => localStorage.setItem(KEYS.model, JSON.stringify(modelConfig)), [modelConfig]);
  useEffect(() => localStorage.setItem(KEYS.excluded, JSON.stringify([...excluded])), [excluded]);
  useEffect(() => localStorage.setItem(KEYS.feedback, JSON.stringify(feedback)), [feedback]);

  const tier = TIERS.find((item) => item.size === tierSize) || TIERS[0];
  const palette = useMemo(() => colorsFor(tier.hexes, excluded), [tier, excluded]);
  const stats = pattern ? tally(pattern.grid) : null;

  const label = useCallback((cell) => labelOf(cell.color, brand), [brand]);

  const rebuild = useCallback(
    (image, overrides = {}) => {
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

  function remember(kind, name, thumb) {
    setLibrary((list) =>
      [{ id: crypto.randomUUID(), kind, name, at: Date.now(), thumb }, ...list].slice(0, 48),
    );
  }

  function adopt(image, url, name, preset, recordUpload) {
    setSource({ image, url, name });
    if (preset) {
      setColumns(preset.columns);
      setThreshold(preset.threshold);
      setMode(preset.mode);
    }
    setManual(false);
    setPage("studio");
    rebuild(image, preset || {});
    if (recordUpload) remember("upload", name, url);
  }

  async function openFile(file) {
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

  function openExample(example) {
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
    setNotice("修改格数、颜色合并或处理模式会重新生成图纸，覆盖手动改动。");
    rebuild(source.image);
    setManual(false);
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

  function editCell(row, col) {
    if (!pattern || !manual) return;
    const grid = pattern.grid.map((line) => line.map((cell) => ({ ...cell })));
    if (!grid[row] || !grid[row][col]) return;
    if (tool === "erase") {
      grid[row][col] = { ...EXTERNAL_CELL };
    } else {
      const color = palette.find((item) => item.hex === selectedHex) || palette[0];
      if (!color) return;
      grid[row][col] = { key: color.key, color: color.hex };
    }
    setPattern({ ...pattern, grid });
  }

  function eraseRect(r1, c1, r2, c2) {
    if (!pattern) return;
    const grid = pattern.grid.map((line) => line.map((cell) => ({ ...cell })));
    for (let row = Math.min(r1, r2); row <= Math.max(r1, r2); row++) {
      for (let col = Math.min(c1, c2); col <= Math.max(c1, c2); col++) {
        if (grid[row]?.[col]) grid[row][col] = { ...EXTERNAL_CELL };
      }
    }
    setPattern({ ...pattern, grid });
  }

  function replaceColor(fromHex) {
    const target = palette.find((item) => item.hex === selectedHex);
    if (!pattern || !target) return;
    const grid = pattern.grid.map((line) =>
      line.map((cell) =>
        cell.color === fromHex ? { key: target.key, color: target.hex } : { ...cell },
      ),
    );
    setPattern({ ...pattern, grid });
  }

  function toggleExcluded(hex) {
    const next = new Set(excluded);
    if (next.has(hex)) next.delete(hex);
    else next.add(hex);
    setExcluded(next);
    if (source?.image) {
      const active = colorsFor(tier.hexes, next);
      rebuild(source.image, { palette: active });
    }
  }

  function exportPalette() {
    const selectedHexValues = palette.map((color) => color.hex);
    downloadBlob(
      "palette.json",
      new Blob([JSON.stringify({ selectedHexValues }, null, 2)], { type: "application/json" }),
    );
  }

  async function importPalette(file) {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.selectedHexValues)) {
      setNotice("文件必须包含 selectedHexValues 数组。");
      return;
    }
    const allow = new Set(data.selectedHexValues.map((hex) => hex.toUpperCase()));
    const next = new Set(COLORS.filter((color) => !allow.has(color.hex)).map((color) => color.hex));
    setTierSize(291);
    setExcluded(next);
    setNotice("色板已导入。");
  }

  function download(settings) {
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
    remember("export", name, canvas.toDataURL("image/png"));
    setDownloadOpen(false);
  }

  function saveModel(config) {
    setModelConfig({ baseUrl: config.baseUrl.trim(), apiKey: config.apiKey.trim(), model: config.model.trim() });
    setModelOpen(false);
    setNotice("模型设置已保存。");
  }

  async function optimize(prompt) {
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
      setNotice(`AI 优化失败：${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  function submitFeedback(message) {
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
    editCell,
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
