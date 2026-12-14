import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { type Hex, type Rgb } from "./color.js";
import { type Example } from "./examples.js";
import { type ModelConfig } from "./model.js";
import { BRANDS, HUE_GROUPS, TIERS, hueGroup } from "./palette.js";
import { gridStep, renderPattern, strokeCells, type GridPoint } from "./render.js";
import { useStudio } from "./useStudio.js";

const GRID_COLORS = ["#3d3832", "#9a3b32", "#2c4f86", "#2c5c4e", "#5b3d78", "#b8612a"];

function ExampleCard({ example, onOpen }: { example: Example; onOpen: () => void }) {
  const url = useMemo(() => example.make().url, [example]);
  return (
    <button type="button" onClick={onOpen}>
      <img src={url} alt="" />
      <b>{example.name}</b>
      <small>{example.note}</small>
    </button>
  );
}

function ModelDialog({ config, onSave, onClose }: { config: ModelConfig; onSave: (config: ModelConfig) => void; onClose: () => void }) {
  const [form, setForm] = useState(config);
  return (
    <div className="sheet" onClick={onClose}>
      <form
        className="dialog"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          onSave(form);
        }}
      >
        <h2>模型设置</h2>
        <p className="note">Key 只存在这个浏览器里。请求从页面直接发到这个地址，接口需要允许浏览器跨域 (CORS)。</p>
        <label htmlFor="model-base-url">接口地址</label>
        <input id="model-base-url" className="wide" value={form.baseUrl} placeholder="https://api.openai.com/v1" onChange={(event) => setForm({ ...form, baseUrl: event.target.value })} />
        <label htmlFor="model-api-key">API Key</label>
        <input id="model-api-key" className="wide" type="password" autoComplete="off" value={form.apiKey} onChange={(event) => setForm({ ...form, apiKey: event.target.value })} />
        <label htmlFor="model-name">模型名称</label>
        <input id="model-name" className="wide" value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })} />
        <div className="actions">
          <button className="ghost" type="button" onClick={onClose}>取消</button>
          <button className="solid" type="submit">保存</button>
        </div>
      </form>
    </div>
  );
}

export function App() {
  const studio = useStudio();
  const previewRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const strokeRef = useRef<GridPoint | null>(null);
  const [drag, setDrag] = useState<GridPoint | null>(null);
  const [downloadForm, setDownloadForm] = useState({
    showGrid: true,
    gridInterval: 10,
    showCoordinates: true,
    showCellNumbers: true,
    includeStats: true,
    exportCsv: false,
    gridLineColor: GRID_COLORS[0],
  });
  const [feedbackText, setFeedbackText] = useState("");
  const [prompt, setPrompt] = useState("");
  const [hue, setHue] = useState<(typeof HUE_GROUPS)[number]>("全部");
  const [accountTab, setAccountTab] = useState<"upload" | "export">("upload");
  const [installEvent, setInstallEvent] = useState<InstallPrompt | null>(null);
  const [lens, setLens] = useState<GridPoint | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      if (isInstallPrompt(event)) setInstallEvent(event);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas || !studio.pattern) return;
    renderPattern(canvas, studio.pattern.grid, studio.pattern, {
      cell: Math.round(18 * studio.zoom),
      gutter: 2,
      showGrid: true,
      gridInterval: 10,
      showCoordinates: false,
      showCellNumbers: studio.zoom >= 1.4,
      includeStats: false,
      paper: "#241f1b",
      gridLineColor: "rgba(247,241,230,0.28)",
      label: studio.label,
    });
  }, [studio.pattern, studio.zoom, studio.label, studio.brand]);

  function cellAt(event: PointerEvent<HTMLCanvasElement>): GridPoint {
    const canvas = previewRef.current;
    if (!canvas) return { row: 0, col: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const step = Math.round(18 * studio.zoom) + 2;
    return {
      col: Math.floor((x - 10) / step),
      row: Math.floor((y - 10) / step),
    };
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (!studio.manual || !studio.pattern) return;
    const cell = cellAt(event);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (studio.tool === "region") {
      setDrag(cell);
      return;
    }
    strokeRef.current = cell;
    studio.editCells([cell]);
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (lens && studio.pattern) setLens(cellAt(event));
    if (!studio.manual || studio.tool === "region" || event.buttons !== 1) return;
    const last = strokeRef.current;
    if (!last) return;
    const cell = cellAt(event);
    studio.editCells(strokeCells(last, cell));
    strokeRef.current = cell;
  }

  function finishPointer(event: PointerEvent<HTMLCanvasElement>, erase: boolean) {
    strokeRef.current = null;
    if (erase && drag && studio.manual && studio.tool === "region") {
      const cell = cellAt(event);
      studio.eraseRect(drag.row, drag.col, cell.row, cell.col);
    }
    setDrag(null);
  }

  const uploads = studio.library.filter((item) => item.kind === "upload");
  const exports = studio.library.filter((item) => item.kind === "export");

  return (
    <div className="app">
      <header className="top">
        <div className="mark">
          <h1>拼豆</h1>
          <p>把一张图收成可以照着拼的格子。</p>
        </div>
        <nav className="nav">
          <button
            className="ghost"
            type="button"
            onClick={() => (installEvent ? installEvent.prompt() : studio.setNotice("这个浏览器没有安装提示。可以继续在页面里使用。"))}
          >
            安装应用
          </button>
          <button className="ghost" type="button" onClick={() => studio.setPage(studio.page === "account" ? "studio" : "account")}>
            {studio.page === "account" ? "返回工作台" : "用户中心"}
          </button>
          <button className="solid" type="button" onClick={() => studio.setModelOpen(true)}>模型设置</button>
        </nav>
      </header>

      {studio.page === "account" ? (
        <main className="account">
          <div className="tools">
            <button type="button" aria-pressed={accountTab === "upload"} onClick={() => setAccountTab("upload")}>上传图片</button>
            <button type="button" aria-pressed={accountTab === "export"} onClick={() => setAccountTab("export")}>导出图纸</button>
          </div>
          <p className="note">共 {(accountTab === "upload" ? uploads : exports).length} 份。记录只留在这台浏览器里。</p>
          <div className="records">
            {(accountTab === "upload" ? uploads : exports).map((item) => (
              <article key={item.id}>
                {item.thumb ? <img src={item.thumb} alt="" /> : null}
                <b>{item.name}</b>
                <small className="note">{new Date(item.at).toLocaleString()}</small>
              </article>
            ))}
          </div>
          {(accountTab === "upload" ? uploads : exports).length === 0 ? (
            <p>还没有{accountTab === "upload" ? "上传图片" : "导出图纸"}记录。</p>
          ) : null}
        </main>
      ) : (
        <main className="stage">
          <section className="board">
            {studio.pattern ? (
              <>
                <div className="tools">
                  <button type="button" onClick={() => studio.setZoom((value) => Math.max(0.6, value - 0.2))}>缩小</button>
                  <span>{Math.round(studio.zoom * 100)}%</span>
                  <button type="button" onClick={() => studio.setZoom((value) => Math.min(2.4, value + 0.2))}>放大</button>
                  <button type="button" onClick={() => studio.setZoom(1)}>适配</button>
                  <button type="button" onClick={() => boardRef.current?.requestFullscreen?.()}>全屏预览</button>
                  <button type="button" aria-pressed={studio.manual} onClick={() => studio.setManual((value) => !value)}>
                    {studio.manual ? "退出手动编辑" : "进入手动编辑"}
                  </button>
                  {studio.manual ? (
                    <>
                      <button type="button" aria-pressed={studio.tool === "paint"} onClick={() => studio.setTool("paint")}>上色</button>
                      <button type="button" aria-pressed={studio.tool === "erase"} onClick={() => studio.setTool("erase")}>橡皮擦</button>
                      <button type="button" aria-pressed={studio.tool === "region"} onClick={() => studio.setTool("region")}>区域擦除</button>
                      <button type="button" aria-pressed={Boolean(lens)} onClick={() => setLens(lens ? null : { row: 0, col: 0 })}>放大镜</button>
                    </>
                  ) : null}
                </div>
                <div className="preview-frame" ref={boardRef}>
                  <div className="preview-wrap">
                    <canvas
                      ref={previewRef}
                      style={{ touchAction: studio.manual ? "none" : "auto" }}
                      onPointerDown={onPointerDown}
                      onPointerUp={(event) => finishPointer(event, true)}
                      onPointerCancel={(event) => finishPointer(event, false)}
                      onPointerMove={onPointerMove}
                    />
                  </div>
                  {lens && studio.pattern ? (
                    <div className="lens" aria-hidden="true">
                      {Array.from({ length: 5 }, (_, y) =>
                        Array.from({ length: 5 }, (_, x) => {
                          const cell = studio.pattern?.grid[lens.row - 2 + y]?.[lens.col - 2 + x];
                          return <i key={`${x}-${y}`} style={{ background: cell && !cell.isExternal ? cell.color : "transparent" }} />;
                        }),
                      )}
                    </div>
                  ) : null}
                </div>
                <p className="note">
                  {studio.pattern.N} × {studio.pattern.M} 格
                  {studio.stats ? ` · ${studio.stats.rows.length} 色 · ${studio.stats.total} 颗` : ""}
                  {studio.manual ? " · 点按格子上色" : ""}
                </p>
              </>
            ) : (
              <>
                <label
                className="drop"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  const file = event.dataTransfer.files?.[0];
                  if (file) studio.openFile(file);
                }}
              >
                  <input
                    hidden
                    type="file"
                    accept="image/png,image/jpeg,.csv,text/csv"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) studio.openFile(file);
                      event.target.value = "";
                    }}
                  />
                  <div>
                    <strong>拖放图片到此处，或点击选择文件</strong>
                    <span>支持 JPG、PNG，或带十六进制颜色的 CSV</span>
                  </div>
                </label>
                <div className="examples">
                  {studio.examples.map((example) => (
                    <ExampleCard key={example.id} example={example} onOpen={() => studio.openExample(example)} />
                  ))}
                </div>
                <p className="note">像素图请让边缘落在格子上，切出来的色块会更干净。</p>
              </>
            )}
            <div className="actions">
              <button className="ghost" type="button" onClick={() => studio.setHelpOpen(true)}>帮助教程</button>
              <button className="ghost" type="button" onClick={() => studio.setFeedbackOpen(true)}>意见反馈</button>
              {studio.pattern ? (
                <button className="ghost" type="button" onClick={studio.reset}>换一张图</button>
              ) : null}
            </div>
          </section>
          <aside className="side">
            <h2>图纸</h2>
            <p className="note">横向格数决定精细度。行数按原图比例算出。</p>
            <h3>图纸设置</h3>
            <label className="field">横向格数
              <input className="wide" type="number" min="10" max="300" value={studio.columns} onChange={(event) => studio.setColumns(Number(event.target.value))} />
            </label>
            <label className="field">颜色合并
              <input className="wide" type="number" min="0" max="100" value={studio.threshold} onChange={(event) => studio.setThreshold(Number(event.target.value))} />
            </label>
            <label className="field">处理模式
              <select value={studio.mode} onChange={(event) => {
                const value = event.target.value;
                if (value === "outline" || value === "dominant" || value === "average") studio.setMode(value);
              }}>
                <option value="outline">轮廓优先</option>
                <option value="dominant">卡通 (主色)</option>
                <option value="average">真实 (平均)</option>
              </select>
            </label>
            <div className="actions">
              <button className="solid" type="button" onClick={studio.applySettings}>应用参数</button>
              <button className="ghost" type="button" onClick={studio.clearBackground}>一键去背景</button>
            </div>
            <h3>让照片更像拼豆画</h3>
            <p className="note">把这张图和提示词发给模型设置里的接口，用返回的图重新生成图纸。</p>
            <button className="ghost" type="button" onClick={() => studio.setAiOpen(true)}>用 AI 优化这张图</button>
            <h3>颜色用量</h3>
            <p className="note">点击色号可排除，再生成时不再使用。在手动编辑里，它会作为批量替换的来源。</p>
            <div className="usage">
              {studio.stats?.rows.map((row) => (
                <button key={row.color} type="button" onClick={() => (studio.manual ? studio.replaceColor(row.color) : studio.toggleExcluded(row.color))}>
                  <i className="dot" style={{ background: row.color }} />
                  {studio.label(row)} {row.count}
                </button>
              ))}
            </div>
            <h3>色板与导出</h3>
            <div className="row">
              {BRANDS.map((item) => (
                <button key={item} className="chip" type="button" aria-pressed={studio.brand === item} onClick={() => studio.setBrand(item)}>{item}</button>
              ))}
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              {TIERS.map((item) => (
                <button key={item.size} className="chip" type="button" aria-pressed={studio.tier.size === item.size} onClick={() => studio.setTierSize(item.size)}>{item.size}色</button>
              ))}
            </div>
            <p className="note">{studio.tier.description}。可用 {studio.palette.length} 色。</p>
            <div className="actions">
              <button className="ghost" type="button" onClick={() => studio.setPaletteOpen(true)}>色板管理</button>
              <button className="coral" type="button" onClick={() => studio.setDownloadOpen(true)} disabled={!studio.pattern}>下载当前图纸</button>
            </div>
          </aside>
        </main>
      )}

      {studio.helpOpen ? (
        <div className="sheet" onClick={() => studio.setHelpOpen(false)}>
          <div className="dialog" onClick={(event) => event.stopPropagation()}>
            <h2>使用教程</h2>
            <h3>1 一般使用流程</h3>
            <p>上传图片，做一次简化，去掉背景，下载图纸。</p>
            <h3>2 处理模式</h3>
            <p>轮廓优先保留色块边界。卡通取格子里的主色。真实用格子里的平均色，过渡更柔。</p>
            <h3>3 档案管理</h3>
            <p>下载的 CSV 可以再导入。色板 JSON 里要有 selectedHexValues。</p>
            <button className="solid" type="button" onClick={() => studio.setHelpOpen(false)}>我知道了</button>
          </div>
        </div>
      ) : null}

      {studio.feedbackOpen ? (
        <div className="sheet" onClick={() => studio.setFeedbackOpen(false)}>
          <form
            className="dialog"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              if (studio.submitFeedback(feedbackText)) setFeedbackText("");
            }}
          >
            <h2>意见反馈</h2>
            <p className="note">告诉我们哪里可以做得更好。最多 2000 字，存在这台浏览器里。</p>
            <textarea className="wide" rows={5} maxLength={2000} value={feedbackText} onChange={(event) => setFeedbackText(event.target.value)} />
            <p className="note">{feedbackText.length}/2000</p>
            <div className="actions">
              <button className="ghost" type="button" onClick={() => studio.setFeedbackOpen(false)}>取消</button>
              <button className="solid" type="submit" disabled={!feedbackText.trim()}>提交反馈</button>
            </div>
          </form>
        </div>
      ) : null}

      {studio.downloadOpen ? (
        <div className="sheet" onClick={() => studio.setDownloadOpen(false)}>
          <form
            className="dialog"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              studio.download(downloadForm);
            }}
          >
            <h2>下载图纸设置</h2>
            {([
              ["showGrid", "显示网格线"],
              ["showCoordinates", "显示坐标数字"],
              ["showCellNumbers", "格内色号"],
              ["includeStats", "包含色号统计"],
              ["exportCsv", "同时导出源数据"],
            ] as const).map(([key, text]) => (
              <label className="field" key={key}>
                {text}
                <input type="checkbox" checked={downloadForm[key]} onChange={(event) => setDownloadForm({ ...downloadForm, [key]: event.target.checked })} />
              </label>
            ))}
            <label className="field">网格间隔
              <input type="number" min="1" max="50" value={downloadForm.gridInterval} onChange={(event) => setDownloadForm({ ...downloadForm, gridInterval: gridStep(event.target.value) })} />
            </label>
            <div className="row">
              {GRID_COLORS.map((color) => (
                <button key={color} type="button" className="swatch" style={{ background: color, color: "#fff" }} onClick={() => setDownloadForm({ ...downloadForm, gridLineColor: color })}>
                  线
                </button>
              ))}
            </div>
            <div className="actions">
              <button className="ghost" type="button" onClick={() => studio.setDownloadOpen(false)}>取消</button>
              <button className="coral" type="submit">下载图纸</button>
            </div>
          </form>
        </div>
      ) : null}

      {studio.aiOpen ? (
        <div className="sheet" onClick={() => studio.setAiOpen(false)}>
          <div className="dialog" onClick={(event) => event.stopPropagation()}>
            <h2>图片优化</h2>
            <label>优化提示词</label>
            <textarea className="wide" rows={3} value={prompt} placeholder="例如：白底，轮廓清楚，少一点渐变" onChange={(event) => setPrompt(event.target.value)} />
            <p className="note">图片和提示词会从这个页面直接发到模型设置里的接口。模型返回图片后会替换原图。</p>
            <div className="actions">
              <button className="ghost" type="button" onClick={() => studio.setAiOpen(false)}>取消</button>
              <button className="solid" type="button" disabled={studio.busy} onClick={() => studio.optimize(prompt)}>
                {studio.busy ? "优化中" : "开始优化"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {studio.modelOpen ? (
        <ModelDialog config={studio.modelConfig} onSave={studio.saveModel} onClose={() => studio.setModelOpen(false)} />
      ) : null}

      {studio.paletteOpen ? (
        <div className="sheet" onClick={() => studio.setPaletteOpen(false)}>
          <div className="dialog" onClick={(event) => event.stopPropagation()}>
            <h2>色板管理</h2>
            <p className="note">点一颗豆子把它排除或加回，下次生成图纸时生效。进入手动编辑后，点一颗是选择画笔，点到已经排除的颜色会把它加回来。导入文件需要 selectedHexValues。</p>
            <div className="row">
              {HUE_GROUPS.map((group) => (
                <button key={group} className="chip" type="button" aria-pressed={hue === group} onClick={() => setHue(group)}>{group}</button>
              ))}
            </div>
            <div className="palette-grid">
              {[...studio.palette, ...TIERS[0].hexes.filter((hex) => studio.excluded.has(hex)).map((hex) => ({ hex, rgb: hexToRgb(hex), key: hex }))]
                .filter((color, index, list) => list.findIndex((item) => item.hex === color.hex) === index)
                .filter((color) => hue === "全部" || hueGroup(color.rgb || hexToRgb(color.hex)) === hue)
                .slice(0, 291)
                .map((color) => (
                  <button
                    key={color.hex}
                    type="button"
                    aria-pressed={!studio.excluded.has(color.hex)}
                    data-brush={studio.manual && studio.selectedHex === color.hex ? "true" : "false"}
                    title={color.hex}
                    style={{ background: color.hex }}
                    onClick={() => {
                      const inTier = studio.tier.hexes.includes(color.hex);
                      if (studio.excluded.has(color.hex) && !inTier) {
                        studio.setNotice("当前色数里没有这颗豆子。");
                        return;
                      }
                      if (studio.manual) {
                        if (!inTier) return;
                        if (studio.excluded.has(color.hex)) studio.toggleExcluded(color.hex);
                        studio.setSelectedHex(color.hex);
                        return;
                      }
                      studio.toggleExcluded(color.hex);
                    }}
                  />
                ))}
            </div>
            <div className="actions">
              <button className="ghost" type="button" onClick={studio.exportPalette}>导出 JSON</button>
              <label className="ghost">
                导入 JSON
                <input
                  hidden
                  type="file"
                  accept="application/json"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) studio.importPalette(file);
                  }}
                />
              </label>
              <button className="solid" type="button" onClick={() => studio.setPaletteOpen(false)}>完成</button>
            </div>
          </div>
        </div>
      ) : null}

      {studio.notice ? (
        <button className="toast" type="button" onClick={() => studio.setNotice("")}>{studio.notice}</button>
      ) : null}
    </div>
  );
}

type InstallPrompt = Event & { prompt: () => void };

function isInstallPrompt(event: Event): event is InstallPrompt {
  return "prompt" in event && typeof event.prompt === "function";
}

function hexToRgb(hex: Hex): Rgb {
  const value = parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}
