import { EXTERNAL_CELL } from "./pattern.js";

function ink(hex) {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150 ? "#1c1915" : "#f7f3ea";
}

export function tally(grid) {
  const counts = new Map();
  let total = 0;
  for (const cell of grid.flat()) {
    if (!cell || cell.isExternal || cell.key === "ERASE") continue;
    const row = counts.get(cell.color) || { color: cell.color, key: cell.key, count: 0 };
    row.count += 1;
    counts.set(cell.color, row);
    total += 1;
  }
  return {
    total,
    rows: [...counts.values()].sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)),
  };
}

export function renderPattern(canvas, grid, size, options) {
  const columns = size.N;
  const rows = size.M;
  const cell = options.cell;
  const gutter = options.gutter ?? 0;
  const pad = options.showCoordinates ? Math.max(22, cell) : 10;
  const stats = options.includeStats ? tally(grid) : null;
  const statsWidth = stats ? 168 : 0;
  const boardWidth = columns * cell + Math.max(0, columns - 1) * gutter;
  const boardHeight = rows * cell + Math.max(0, rows - 1) * gutter;
  canvas.width = pad + boardWidth + 16 + statsWidth;
  canvas.height = Math.max(pad + boardHeight + 16, stats ? 36 + stats.rows.length * 18 : 0);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = options.paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `600 ${Math.max(10, Math.floor(cell * 0.34))}px "Noto Sans SC", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (options.showCoordinates) {
    ctx.fillStyle = "#8a8175";
    ctx.font = `560 11px "Noto Sans SC", sans-serif`;
    for (let col = 0; col < columns; col += options.gridInterval) {
      ctx.fillText(String(col + 1), pad + col * (cell + gutter) + cell / 2, pad / 2);
    }
    for (let row = 0; row < rows; row += options.gridInterval) {
      ctx.fillText(String(row + 1), pad / 2, pad + row * (cell + gutter) + cell / 2);
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const bead = grid[row][col];
      const x = pad + col * (cell + gutter);
      const y = pad + row * (cell + gutter);
      if (bead && !bead.isExternal) {
        ctx.fillStyle = bead.color;
        ctx.fillRect(x, y, cell, cell);
        if (options.showCellNumbers) {
          ctx.fillStyle = ink(bead.color);
          ctx.font = `650 ${Math.max(8, Math.floor(cell * 0.32))}px "Noto Sans SC", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(options.label(bead), x + cell / 2, y + cell / 2);
        }
      }
      if (options.showGrid && bead && !bead.isExternal) {
        const major =
          col % options.gridInterval === 0 ||
          row % options.gridInterval === 0 ||
          (col + 1) % options.gridInterval === 0 ||
          (row + 1) % options.gridInterval === 0;
        ctx.strokeStyle = major ? options.gridLineColor : "rgba(28,25,21,0.18)";
        ctx.lineWidth = major ? 1.25 : 0.5;
        ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      }
    }
  }
  if (stats) {
    const x = pad + boardWidth + 18;
    ctx.fillStyle = "#1c1915";
    ctx.textAlign = "left";
    ctx.font = `650 13px "Noto Sans SC", sans-serif`;
    ctx.fillText(`${stats.total} 颗`, x, 22);
    stats.rows.forEach((row, index) => {
      const y = 44 + index * 18;
      ctx.fillStyle = row.color;
      ctx.fillRect(x, y - 8, 12, 12);
      ctx.fillStyle = "#1c1915";
      ctx.font = `560 12px "Noto Sans SC", sans-serif`;
      ctx.fillText(`${options.label(row)}  ${row.count}`, x + 18, y);
    });
  }
}

export function gridToCsv(grid, label) {
  return grid
    .map((row) => row.map((cell) => (cell && !cell.isExternal ? label(cell) : "")).join(","))
    .join("\n");
}

export function parseHexCsv(text) {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(",").map((part) => part.trim()));
  const width = Math.max(...rows.map((row) => row.length));
  if (!rows.length || width < 2) return null;
  const looksHex = rows.some((row) => row.some((part) => /^#?[0-9a-fA-F]{6}$/.test(part)));
  if (!looksHex) return null;
  return rows.map((row) =>
    Array.from({ length: width }, (_, col) => {
      const part = row[col] || "";
      if (!/^#?[0-9a-fA-F]{6}$/.test(part)) return { ...EXTERNAL_CELL };
      const hex = part.startsWith("#") ? part.toUpperCase() : `#${part.toUpperCase()}`;
      return { key: hex, color: hex };
    }),
  );
}

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
