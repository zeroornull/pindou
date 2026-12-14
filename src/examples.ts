function canvasOf(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");
  draw(ctx);
  return {
    image: ctx.getImageData(0, 0, width, height),
    url: canvas.toDataURL("image/png"),
  };
}

function fill(ctx: CanvasRenderingContext2D, color: string, d: string) {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(d));
}

function stroke(ctx: CanvasRenderingContext2D, color: string, width: number, d: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(new Path2D(d));
}

function oval(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function ring(ctx: CanvasRenderingContext2D, color: string, width: number, x: number, y: number, rx: number, ry: number, end = Math.PI * 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, end);
  ctx.stroke();
}

function at(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, scale: number, draw: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  draw();
  ctx.restore();
}

function within(ctx: CanvasRenderingContext2D, d: string, draw: () => void) {
  ctx.save();
  ctx.clip(new Path2D(d));
  draw();
  ctx.restore();
}

const LEAF = "M0 0C25 -22 70 -26 100 0C70 26 25 22 0 0Z";
const PETAL = "M0 -16C26 -42 68 -44 84 -14C92 6 78 34 52 40C28 44 6 28 0 16Z";

function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, scale: number) {
  at(ctx, x, y, angle, scale, () => {
    fill(ctx, "#2E5132", LEAF);
    fill(ctx, "#4E846D", "M0 0C25 22 70 26 100 0Z");
    fill(ctx, "#9CAB5A", "M18 -6C38 -16 62 -16 82 -6C62 -10 38 -10 18 -6Z");
  });
}

function camellia() {
  return canvasOf(320, 320, (ctx) => {
    ctx.lineCap = "round";
    stroke(ctx, "#6C372F", 14, "M18 316C60 268 100 226 150 170C190 126 230 88 272 46");
    stroke(ctx, "#6C372F", 9, "M66 262C84 248 96 240 106 230");
    stroke(ctx, "#8D614C", 5, "M24 304C62 262 96 226 132 188");
    leaf(ctx, 92, 232, -2.4, 1);
    leaf(ctx, 66, 262, 0.35, 1.15);
    leaf(ctx, 236, 80, 0.5, 0.82);
    at(ctx, 274, 44, 0.7, 1, () => {
      fill(ctx, "#BC0028", "M0 -28C14 -28 20 -10 17 4L-17 4C-20 -10 -14 -28 0 -28Z");
      fill(ctx, "#E54B4F", "M-6 -22C2 -26 9 -16 9 -6L0 -6C-2 -12 -4 -16 -6 -22Z");
      fill(ctx, "#5D722A", "M-19 -2C-10 -8 10 -8 19 -2C17 14 9 20 0 20C-9 20 -17 14 -19 -2Z");
    });
    at(ctx, 150, 156, 0, 0.92, () => {
      for (let i = 0; i < 6; i++) {
        at(ctx, 0, 0, (i * Math.PI) / 3 + 0.2, 1, () => fill(ctx, i % 2 ? "#971937" : "#BC0028", PETAL));
      }
      for (let i = 0; i < 5; i++) {
        at(ctx, 0, 0, (i * 2 * Math.PI) / 5 + 0.75, 0.66, () => fill(ctx, i % 2 ? "#C1444A" : "#E54B4F", PETAL));
      }
      for (const angle of [-2.3, -1.4]) {
        at(ctx, 0, 0, angle, 0.66, () => fill(ctx, "#FD7C72", "M44 -30C64 -34 82 -22 84 -8C70 -16 56 -18 44 -30Z"));
      }
      oval(ctx, "#FFD67D", 0, 0, 25, 25);
      for (let i = 0; i < 10; i++) {
        const angle = (i * Math.PI) / 5;
        oval(ctx, "#E99C17", Math.cos(angle) * 17, Math.sin(angle) * 17, 5, 5);
      }
      oval(ctx, "#FAF4C8", 0, 0, 8, 8);
    });
  });
}

const KOI_BODY =
  "M0 -140C24 -140 40 -112 42 -72C44 -30 38 20 26 60C20 80 16 92 14 102L-10 102C-16 90 -24 70 -32 40C-42 0 -44 -40 -42 -72C-40 -112 -24 -140 0 -140Z";
const KOI_RED = [
  "M-30 -112C-18 -132 16 -134 30 -112C36 -96 26 -84 10 -86C-6 -84 -24 -90 -30 -112Z",
  "M-46 -66C-24 -74 14 -70 46 -60L46 -8C30 0 14 -12 -2 -4C-18 4 -34 0 -46 -12Z",
  "M-40 20C-18 12 10 18 40 30L40 70C24 74 8 64 -6 70C-18 74 -32 66 -40 56Z",
];
const KOI_INK = [
  "M8 -50C22 -56 36 -44 32 -30C26 -22 12 -24 6 -34C4 -40 4 -46 8 -50Z",
  "M-44 -6C-32 -12 -18 -6 -18 6C-18 18 -32 20 -44 14Z",
  "M0 74C14 68 26 80 20 94C10 100 -2 92 0 74Z",
];
import { type PixelMode } from "./pattern.js";

const INK = "#2F2B2F";

function koiSkin(ctx: CanvasRenderingContext2D, white: string, red: string) {
  fill(ctx, white, KOI_BODY);
  for (const d of KOI_RED) fill(ctx, red, d);
  for (const d of KOI_INK) fill(ctx, INK, d);
}

function koi() {
  return canvasOf(320, 320, (ctx) => {
    at(ctx, 160, 166, 0.7, 0.86, () => {
      fill(ctx, "#FCDDD2", "M12 96C30 120 58 150 62 184C44 174 22 160 4 140C-12 160 -34 174 -54 180C-46 148 -22 118 -10 96Z");
      fill(ctx, "#FEC2A6", "M10 98C20 116 30 132 34 150C24 146 12 138 4 128C-6 138 -18 146 -28 150C-22 130 -14 114 -8 98Z");
      for (const side of [1, -1]) {
        ctx.save();
        ctx.scale(side, 1);
        fill(ctx, "#FCDDD2", "M34 -70C64 -76 92 -52 96 -20C82 -26 60 -36 34 -46Z");
        fill(ctx, INK, "M34 -70C48 -72 62 -64 66 -52C56 -48 44 -46 34 -46Z");
        fill(ctx, "#FCDDD2", "M22 30C40 30 56 44 58 60C46 54 34 48 20 46Z");
        ctx.restore();
      }
      within(ctx, KOI_BODY, () => {
        koiSkin(ctx, "#FFF5ED", "#D50D21");
        within(ctx, "M18 -136C32 -118 32 -100 30 -72C30 -30 26 20 16 60C12 80 8 92 6 104L70 104L70 -140Z", () =>
          koiSkin(ctx, "#D8D5CE", "#BC0028"),
        );
      });
      oval(ctx, INK, -26, -108, 6, 6);
      oval(ctx, INK, 26, -108, 6, 6);
    });
  });
}

const BOWL = "M58 126C64 176 90 220 120 242L200 242C230 220 256 176 262 126C262 140 216 148 160 148C104 148 58 140 58 126Z";
const LID = "M66 124C70 94 112 76 160 76C208 76 250 94 254 124C254 132 212 138 160 138C108 138 66 132 66 124Z";
const KNOB = "M144 80L146 58C150 52 170 52 174 58L176 80Z";
const PORCELAIN = "#FDFBFF";
const SHADE = "#CECDD5";
const WASH = "#BBCFED";
const BLUE = "#3677D2";
const COBALT = "#34488E";

function gaiwan() {
  return canvasOf(320, 320, (ctx) => {
    fill(ctx, SHADE, "M38 256C44 286 100 300 160 300C220 300 276 286 282 256Z");
    fill(ctx, PORCELAIN, "M38 256C44 278 100 290 160 290C220 290 276 278 282 256Z");
    oval(ctx, COBALT, 160, 254, 122, 26);
    oval(ctx, "#E6EEF2", 160, 254, 113, 20);
    oval(ctx, WASH, 160, 252, 72, 12);

    oval(ctx, "#8490A6", 160, 126, 102, 22);
    fill(ctx, PORCELAIN, BOWL);
    within(ctx, BOWL, () => {
      fill(ctx, SHADE, "M212 126C214 176 202 216 184 246L270 246L270 126Z");
      ring(ctx, COBALT, 16, 160, 126, 102, 22);
      ring(ctx, BLUE, 5, 160, 130, 104, 32, Math.PI);
      ctx.lineCap = "round";
      stroke(ctx, BLUE, 7, "M62 176C84 156 110 204 136 186M258 176C236 156 210 204 184 186");
      for (const [x, y, angle] of [[84, 162, -0.6], [110, 198, 2.2], [236, 162, -2.5], [210, 198, 0.9]]) {
        at(ctx, x, y, angle, 0.22, () => fill(ctx, COBALT, LEAF));
      }
      oval(ctx, COBALT, 160, 186, 21, 18);
      oval(ctx, WASH, 160, 186, 12, 10);
      oval(ctx, COBALT, 160, 186, 5, 4);
      fill(ctx, COBALT, "M60 222L260 222L260 242L60 242Z");
      for (let x = 122; x <= 198; x += 19) {
        fill(ctx, WASH, `M${x} 240C${x - 8} 234 ${x - 7} 228 ${x} 224C${x + 7} 228 ${x + 8} 234 ${x} 240Z`);
      }
    });

    fill(ctx, PORCELAIN, LID);
    within(ctx, LID, () => {
      fill(ctx, SHADE, "M212 78C232 90 246 104 250 124L250 140L270 140L270 78Z");
      ring(ctx, COBALT, 14, 160, 124, 94, 14);
      for (const angle of [0.35, 0.95, 1.57, 2.19, 2.79]) {
        at(ctx, 160 + Math.cos(angle) * 66, 102 + Math.sin(angle) * 12, 0, 1.4, () => {
          fill(ctx, BLUE, "M0 8C-8 2 -7 -6 0 -10C7 -6 8 2 0 8Z");
          fill(ctx, WASH, "M0 4C-3 1 -3 -3 0 -5C3 -3 3 1 0 4Z");
        });
      }
      ring(ctx, COBALT, 6, 160, 82, 26, 6, Math.PI);
    });

    fill(ctx, PORCELAIN, KNOB);
    within(ctx, KNOB, () => {
      fill(ctx, SHADE, "M166 50L180 50L180 80L168 80Z");
      fill(ctx, COBALT, "M140 66L180 66L180 72L140 72Z");
    });
    oval(ctx, "#E6EEF2", 160, 56, 14, 4);
  });
}

export type Example = {
  id: string;
  name: string;
  note: string;
  columns: number;
  threshold: number;
  mode: PixelMode;
  make: () => { image: ImageData; url: string };
};

export const EXAMPLES: Example[] = [
  { id: "camellia", name: "山茶花枝", note: "红山茶一朵，带花苞和三片叶", columns: 52, mode: "dominant", threshold: 20, make: camellia },
  { id: "koi", name: "红白锦鲤", note: "白底红纹，带墨斑和黑鳍根", columns: 56, mode: "dominant", threshold: 20, make: koi },
  { id: "gaiwan", name: "青花盖碗", note: "盖、碗、托三件，缠枝花纹", columns: 48, mode: "dominant", threshold: 20, make: gaiwan },
];
