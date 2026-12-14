function canvasOf(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  draw(ctx, width, height);
  return {
    name: "",
    image: ctx.getImageData(0, 0, width, height),
    url: canvas.toDataURL("image/png"),
  };
}

function strawberry() {
  return canvasOf(180, 180, (ctx) => {
    ctx.clearRect(0, 0, 180, 180);
    ctx.fillStyle = "#d23a32";
    ctx.beginPath();
    ctx.ellipse(90, 108, 58, 64, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2e4a0";
    for (const [x, y] of [
      [70, 90],
      [108, 96],
      [84, 122],
      [112, 128],
      [78, 150],
      [104, 154],
    ]) {
      ctx.beginPath();
      ctx.ellipse(x, y, 4, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#3d8a45";
    ctx.beginPath();
    ctx.ellipse(78, 48, 22, 10, -0.6, 0, Math.PI * 2);
    ctx.ellipse(104, 46, 20, 9, 0.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

function cat() {
  return canvasOf(180, 180, (ctx) => {
    ctx.clearRect(0, 0, 180, 180);
    ctx.fillStyle = "#e7d7c3";
    ctx.beginPath();
    ctx.moveTo(48, 78);
    ctx.lineTo(62, 28);
    ctx.lineTo(92, 62);
    ctx.lineTo(118, 28);
    ctx.lineTo(132, 78);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(90, 104, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1c1915";
    ctx.beginPath();
    ctx.arc(72, 100, 6, 0, Math.PI * 2);
    ctx.arc(108, 100, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c4492c";
    ctx.beginPath();
    ctx.moveTo(90, 108);
    ctx.lineTo(84, 118);
    ctx.lineTo(96, 118);
    ctx.fill();
  });
}

function rocket() {
  return canvasOf(160, 220, (ctx, width, height) => {
    ctx.fillStyle = "#8fd0e8";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#f4f1ea";
    ctx.beginPath();
    ctx.moveTo(80, 24);
    ctx.lineTo(112, 92);
    ctx.lineTo(112, 168);
    ctx.lineTo(48, 168);
    ctx.lineTo(48, 92);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2f5d50";
    ctx.fillRect(48, 150, 64, 16);
    ctx.beginPath();
    ctx.moveTo(48, 150);
    ctx.lineTo(24, 188);
    ctx.lineTo(48, 176);
    ctx.moveTo(112, 150);
    ctx.lineTo(136, 188);
    ctx.lineTo(112, 176);
    ctx.fill();
    ctx.fillStyle = "#c4492c";
    ctx.beginPath();
    ctx.arc(80, 112, 14, 0, Math.PI * 2);
    ctx.fill();
  });
}

export const EXAMPLES = [
  { id: "berry", name: "草莓", note: "少色入门", columns: 16, mode: "dominant", threshold: 8, make: strawberry },
  { id: "cat", name: "小猫头像", note: "透明背景", columns: 24, mode: "outline", threshold: 6, make: cat },
  { id: "rocket", name: "小火箭", note: "像素格对齐", columns: 20, mode: "outline", threshold: 4, make: rocket },
];
