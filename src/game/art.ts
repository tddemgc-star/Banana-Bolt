/** Illustrated jungle art. Drawn once into tiles, then the runner blits them. */

const INK = "#24160e";
const FUR = "#e0a15a";
const FUR_DEEP = "#b87432";
const FUR_DARK = "#8d5524";
const CREAM = "#f6e7c1";
const PAPER = "#f6f1e3";
const BANANA = "#f0c14b";
const BANANA_DEEP = "#d99a1e";
const LEAF = "#1f8a45";
const LEAF_DEEP = "#14693a";
const BANDANA = "#d84a3a";

export type MonkeyPose = {
  phase: number;
  air: number;
  slide: number;
  squashX: number;
  squashY: number;
  hurt: number;
  dead: boolean;
  blink: boolean;
};

export class Scenery {
  private far: HTMLCanvasElement;
  private mid: HTMLCanvasElement;
  private ground: HTMLCanvasElement;
  readonly farW = 1800;
  readonly midW = 1600;
  readonly groundW = 512;

  constructor() {
    this.far = tile(this.farW, 520, paintFar);
    this.mid = tile(this.midW, 560, paintMid);
    this.ground = tile(this.groundW, 240, paintGround);
  }

  draw(
    ctx: CanvasRenderingContext2D,
    scroll: number,
    viewW: number,
    viewH: number,
    groundY: number,
  ): void {
    const sky = ctx.createLinearGradient(0, 0, 0, viewH);
    sky.addColorStop(0, "#07140f");
    sky.addColorStop(0.42, "#12382a");
    sky.addColorStop(0.72, "#e7b85a");
    sky.addColorStop(0.86, "#2f8a48");
    sky.addColorStop(1, "#3d2818");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, viewW, viewH);

    const sunX = viewW * 0.78;
    const sunY = groundY * 0.38;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, viewH * 0.42);
    glow.addColorStop(0, "rgba(255, 236, 180, 0.95)");
    glow.addColorStop(0.35, "rgba(240, 193, 75, 0.38)");
    glow.addColorStop(1, "rgba(240, 193, 75, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, viewH * 0.42, 0, Math.PI * 2);
    ctx.fill();

    const farH = Math.min(viewH * 0.62, 460);
    blitRepeat(ctx, this.far, scroll * 0.18, groundY - farH + 30, farH, viewW);
    const midH = Math.min(viewH * 0.58, 440);
    blitRepeat(ctx, this.mid, scroll * 0.42, groundY - midH + 70, midH, viewW);
    blitRepeat(ctx, this.ground, scroll, groundY - 36, viewH - groundY + 48, viewW);
  }
}

function tile(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  paint(ctx, w, h);
  return c;
}

function blitRepeat(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  scroll: number,
  y: number,
  h: number,
  viewW: number,
): void {
  const w = (img.width / img.height) * h;
  if (w <= 1) return;
  let x = -((scroll % w) + w) % w;
  if (x > 0) x -= w;
  for (; x < viewW; x += w) ctx.drawImage(img, x, y, w, h);
}

function paintFar(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  hill(ctx, "#0c3a28", h * 0.72, 36, w);
  for (let i = 0; i < 14; i++) {
    const x = (i + 0.35) * (w / 14);
    const s = 0.7 + ((i * 37) % 10) / 18;
    blobTree(ctx, x, h * 0.78, s, "#0e3324", "#082016");
  }
  ctx.fillStyle = "rgba(180, 220, 190, 0.08)";
  ctx.fillRect(0, h * 0.62, w, 28);
}

function paintMid(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    const x = 40 + i * (w / 8);
    const s = 0.85 + ((i * 13) % 5) / 10;
    trunk(ctx, x, h * 0.92, 18 * s, h * 0.55);
    blobTree(ctx, x, h * 0.62, s * 1.15, "#1c7a42", "#145c32");
    leaf(ctx, x - 50 * s, h * 0.58, -0.8, 70 * s, "#2f9a4e");
    leaf(ctx, x + 20 * s, h * 0.5, 0.5, 78 * s, "#37a856");
    if (i % 2 === 0) {
      ctx.fillStyle = BANANA;
      ctx.beginPath();
      ctx.ellipse(x + 24 * s, h * 0.6, 7, 4, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // hanging vines between crowns
  ctx.strokeStyle = "#14693a";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const x = 120 + i * (w / 6);
    ctx.beginPath();
    ctx.moveTo(x, h * 0.28);
    ctx.quadraticCurveTo(x + 16, h * 0.48, x - 6, h * 0.7);
    ctx.stroke();
  }
}

function paintGround(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const dirt = ctx.createLinearGradient(0, 0, 0, h);
  dirt.addColorStop(0, "#6a4328");
  dirt.addColorStop(0.35, "#4e3018");
  dirt.addColorStop(1, "#2c1a0e");
  ctx.fillStyle = dirt;
  ctx.fillRect(0, 28, w, h);

  ctx.fillStyle = "#237a3e";
  ctx.beginPath();
  ctx.moveTo(0, 40);
  for (let x = 0; x <= w; x += 8) {
    const y = 30 + Math.sin(x * 0.07) * 6 + Math.sin(x * 0.17) * 3;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, 70);
  ctx.lineTo(0, 70);
  ctx.fill();

  ctx.fillStyle = "#3eaa58";
  for (let x = 6; x < w; x += 18) {
    const y = 32 + Math.sin(x * 0.11) * 4;
    tuft(ctx, x, y, 10 + (x % 7));
  }

  ctx.fillStyle = "rgba(246, 225, 180, 0.28)";
  for (let i = 0; i < 10; i++) {
    const x = (i * 53 + 12) % w;
    ctx.beginPath();
    ctx.ellipse(x, 90 + (i % 4) * 28, 5 + (i % 3), 3.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function hill(ctx: CanvasRenderingContext2D, color: string, base: number, amp: number, w: number): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, base);
  for (let x = 0; x <= w; x += 10) {
    ctx.lineTo(x, base - amp - Math.sin(x * 0.01) * amp - Math.sin(x * 0.023) * amp * 0.4);
  }
  ctx.lineTo(w, 2000);
  ctx.lineTo(0, 2000);
  ctx.fill();
}

function trunk(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = "#3a2416";
  round(ctx, x - w / 2, y - h, w, h, 8);
  ctx.fillStyle = "rgba(246, 225, 180, 0.18)";
  round(ctx, x - w / 2 + 3, y - h + 8, w * 0.28, h * 0.7, 6);
}

function blobTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  color: string,
  dark: string,
): void {
  const puffs: Array<[number, number, number]> = [
    [0, 0, 46],
    [-38, 10, 34],
    [36, 8, 36],
    [-16, -28, 30],
    [18, -26, 28],
    [0, -10, 22],
  ];
  ctx.fillStyle = dark;
  for (const [dx, dy, r] of puffs) {
    ctx.beginPath();
    ctx.arc(x + dx * s + 4, y + dy * s + 6, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = color;
  for (const [dx, dy, r] of puffs) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(190, 240, 170, 0.22)";
  ctx.beginPath();
  ctx.arc(x - 16 * s, y - 22 * s, 18 * s, 0, Math.PI * 2);
  ctx.fill();
}

function leaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot: number,
  len: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = "#0e3a22";
  ctx.beginPath();
  ctx.ellipse(len / 2 + 2, 3, len / 2, len / 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 7.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(8, 40, 20, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(len - 6, 0);
  ctx.stroke();
  ctx.restore();
}

function tuft(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - 4, y - h * 0.6, x - 8, y - h);
  ctx.quadraticCurveTo(x - 2, y - h * 0.5, x, y);
  ctx.quadraticCurveTo(x + 2, y - h * 0.7, x + 1, y - h * 1.05);
  ctx.quadraticCurveTo(x + 4, y - h * 0.4, x, y);
  ctx.quadraticCurveTo(x + 6, y - h * 0.55, x + 10, y - h * 0.85);
  ctx.quadraticCurveTo(x + 4, y - h * 0.3, x, y);
  ctx.fill();
}

function round(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function blob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  stroke = true,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (stroke) {
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.8, rx - 3), Math.max(0.8, ry - 3), 0, 0, Math.PI * 2);
  }
  ctx.fillStyle = fill;
  ctx.fill();
}

function limb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
): void {
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + 6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function drawMonkey(ctx: CanvasRenderingContext2D, pose: MonkeyPose): void {
  const slide = pose.slide;
  const air = pose.air * (1 - slide);
  const run = (1 - air) * (1 - slide);
  const p = pose.phase;

  ctx.save();
  if (pose.hurt > 0.02) ctx.filter = `brightness(${(1 + pose.hurt * 2.5).toFixed(2)})`;

  ctx.translate(0, -76);
  ctx.scale(pose.squashX, pose.squashY);
  ctx.translate(0, 76);

  ctx.translate(8 * slide, 6 * slide);
  ctx.rotate(-0.5 * slide);
  ctx.translate(0, Math.sin(p * 2) * 3.5 * run);

  drawTail(ctx, p, run, air);
  drawLeg(ctx, p, true, run, air, slide);
  drawArm(ctx, p, true, run, air, slide);

  blob(ctx, -2, -84, 30, 34, FUR);
  blob(ctx, 8, -78, 15, 18, CREAM);

  // bandana
  ctx.fillStyle = BANDANA;
  ctx.beginPath();
  ctx.moveTo(-18, -104);
  ctx.quadraticCurveTo(6, -116, 22, -104);
  ctx.quadraticCurveTo(8, -96, -14, -98);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-16, -102);
  ctx.quadraticCurveTo(-36, -108 + Math.sin(p) * 4, -48, -92);
  ctx.quadraticCurveTo(-30, -96, -12, -98);
  ctx.fill();

  drawLeg(ctx, p + Math.PI, false, run, air, slide);
  drawArm(ctx, p + Math.PI, false, run, air, slide);
  drawHead(ctx, pose, p);

  ctx.restore();
}

function drawTail(ctx: CanvasRenderingContext2D, phase: number, run: number, air: number): void {
  const wag = Math.sin(phase) * (10 + air * 8);
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(-20, -70);
  ctx.quadraticCurveTo(-62, -30 + wag, -40, -108 - air * 16);
  ctx.stroke();
  ctx.strokeStyle = FUR_DEEP;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-20, -70);
  ctx.quadraticCurveTo(-62, -30 + wag, -40, -108 - air * 16);
  ctx.stroke();
  void run;
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  phase: number,
  back: boolean,
  run: number,
  air: number,
  slide: number,
): void {
  const swing = Math.sin(phase);
  const lift = Math.max(0, swing);
  const hipX = back ? -10 : 8;
  const hipY = -62;
  let kneeX = hipX + swing * 16 * run;
  let kneeY = -34 - lift * 8 * run;
  let footX = hipX + swing * 32 * run;
  let footY = -lift * 18 * run;

  kneeX = lerp(kneeX, hipX + (back ? -16 : 20), air);
  kneeY = lerp(kneeY, -68, air);
  footX = lerp(footX, hipX + (back ? -4 : 18), air);
  footY = lerp(footY, -36, air);

  kneeX = lerp(kneeX, hipX + (back ? -36 : -4), slide);
  kneeY = lerp(kneeY, -18, slide);
  footX = lerp(footX, hipX + (back ? -58 : -16), slide);
  footY = lerp(footY, -4, slide);

  const color = back ? FUR_DARK : FUR;
  limb(ctx, hipX, hipY, kneeX, kneeY, back ? 12 : 13, color);
  limb(ctx, kneeX, kneeY, footX, footY, back ? 10 : 11, color);
  blob(ctx, footX + 7, footY + 1, 9, 5, color);
}

function drawArm(
  ctx: CanvasRenderingContext2D,
  phase: number,
  back: boolean,
  run: number,
  air: number,
  slide: number,
): void {
  const swing = Math.sin(phase);
  const shoulderX = back ? -8 : 6;
  const shoulderY = -102;
  let handX = shoulderX + 8 + swing * 24 * run;
  let handY = -70 + Math.cos(phase) * 10 * run;
  let elbowX = shoulderX + swing * 10 * run;
  let elbowY = -86;

  handX = lerp(handX, shoulderX + (back ? -8 : 18), air);
  handY = lerp(handY, -148, air);
  elbowX = lerp(elbowX, shoulderX + (back ? -4 : 10), air);
  elbowY = lerp(elbowY, -124, air);

  handX = lerp(handX, back ? -10 : 52, slide);
  handY = lerp(handY, -36, slide);
  elbowX = lerp(elbowX, back ? -6 : 28, slide);
  elbowY = lerp(elbowY, -48, slide);

  const color = back ? FUR_DARK : FUR;
  limb(ctx, shoulderX, shoulderY, elbowX, elbowY, back ? 9 : 10, color);
  limb(ctx, elbowX, elbowY, handX, handY, back ? 8 : 9, color);
  blob(ctx, handX, handY, 6, 6, color);
}

function drawHead(ctx: CanvasRenderingContext2D, pose: MonkeyPose, phase: number): void {
  blob(ctx, -18, -132, 12, 14, FUR_DEEP);
  blob(ctx, 10, -128, 32, 30, FUR);
  blob(ctx, 30, -138, 9, 10, FUR);
  blob(ctx, 30, -138, 4.5, 5.5, "#f3c49a", false);
  blob(ctx, 26, -116, 16, 12, CREAM);

  if (pose.dead) {
    dizzy(ctx, 14, -136);
    dizzy(ctx, 28, -134);
  } else if (pose.blink) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(8, -134);
    ctx.quadraticCurveTo(14, -130, 20, -134);
    ctx.moveTo(24, -132);
    ctx.quadraticCurveTo(30, -128, 36, -132);
    ctx.stroke();
  } else {
    blob(ctx, 16, -134, 7.2, 8.2, PAPER);
    blob(ctx, 30, -132, 6.4, 7.4, PAPER);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(18.2, -133, 3.1, 0, Math.PI * 2);
    ctx.arc(32, -131, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(19.4, -135.2, 1.3, 0, Math.PI * 2);
    ctx.arc(33.1, -133.2, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  blob(ctx, 38, -118, 4.2, 3.2, "#6a3e28", false);

  ctx.strokeStyle = pose.dead ? BANDANA : "#6a3e28";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (pose.dead) {
    ctx.arc(30, -110, 5, Math.PI + 0.4, -0.4);
  } else {
    ctx.arc(30, -112, 6, 0.2, Math.PI - 0.35);
  }
  ctx.stroke();

  ctx.fillStyle = "rgba(216, 90, 70, 0.4)";
  ctx.beginPath();
  ctx.ellipse(12, -120, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // brow flicker while running hard
  void phase;
}

function dizzy(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 1.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 1, y + 1, 1.6, 0, Math.PI * 2);
  ctx.stroke();
}

const obstacleCache = new Map<string, HTMLCanvasElement>();

export function drawObstacle(
  ctx: CanvasRenderingContext2D,
  kind: "log" | "rock" | "vine",
  seed: number,
  x: number,
  groundY: number,
  shake: number,
): void {
  const jx = Math.sin(shake * 40) * shake * 6;
  ctx.save();
  ctx.translate(jx, 0);
  if (kind === "log") {
    const sprite = cached("log" + (seed % 3 | 0), 320, 180, (c) => paintLog(c, seed));
    ctx.drawImage(sprite, x - 10, groundY - 108, 176, 112);
  } else if (kind === "rock") {
    const sprite = cached("rock" + (seed % 3 | 0), 280, 260, (c) => paintRock(c, seed));
    ctx.drawImage(sprite, x - 16, groundY - 150, 148, 156);
  } else {
    paintVine(ctx, x, groundY, seed);
  }
  ctx.restore();
}

function cached(
  key: string,
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const hit = obstacleCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) paint(ctx);
  obstacleCache.set(key, c);
  return c;
}

function paintLog(ctx: CanvasRenderingContext2D, seed: number): void {
  ctx.translate(16, 20);
  ctx.fillStyle = "rgba(20, 12, 8, 0.25)";
  ctx.beginPath();
  ctx.ellipse(140, 140, 110, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = INK;
  round(ctx, 8, 48, 268, 78, 36);
  const wood = ctx.createLinearGradient(0, 48, 0, 126);
  wood.addColorStop(0, "#a86b3c");
  wood.addColorStop(0.45, "#6b3e22");
  wood.addColorStop(1, "#4a2a16");
  ctx.fillStyle = wood;
  round(ctx, 14, 54, 256, 66, 30);

  ctx.strokeStyle = "rgba(36, 18, 8, 0.35)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(40, 70 + i * 14);
    ctx.bezierCurveTo(110, 64 + i * 14, 180, 82 + i * 12, 250, 68 + i * 14);
    ctx.stroke();
  }

  // cut end
  blob(ctx, 48, 86, 34, 32, "#c4925a");
  ctx.strokeStyle = "rgba(74, 42, 22, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(48, 86, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(48, 86, 8, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#2f9a4a";
  ctx.beginPath();
  ctx.ellipse(150, 58, 28, 12, -0.2, 0, Math.PI * 2);
  ctx.ellipse(196, 64, 20, 9, 0.4, 0, Math.PI * 2);
  ctx.fill();
  leaf(ctx, 210, 52, -0.4 + (seed % 1), 54, "#3eaa58");
}

function paintRock(ctx: CanvasRenderingContext2D, seed: number): void {
  ctx.fillStyle = "rgba(20, 12, 8, 0.25)";
  ctx.beginPath();
  ctx.ellipse(140, 230, 90, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  const stones: Array<[number, number, number, number]> = [
    [150, 150, 78, 64],
    [92, 168, 52, 46],
    [196, 160, 48, 50],
    [140, 112, 46, 40],
  ];
  for (const [x, y, rx, ry] of stones) blob(ctx, x, y, rx, ry, "#6d6258");
  blob(ctx, 128, 104, 22, 16, "rgba(230, 224, 210, 0.35)", false);
  ctx.fillStyle = LEAF;
  ctx.beginPath();
  ctx.ellipse(150, 96, 26, 12, -0.3, 0, Math.PI * 2);
  ctx.ellipse(176, 108, 16, 8, 0.5, 0, Math.PI * 2);
  ctx.fill();
  leaf(ctx, 168, 78, -0.8 + (seed % 1) * 0.2, 42, "#37a856");
  ctx.strokeStyle = "rgba(36, 22, 14, 0.4)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(120, 150);
  ctx.quadraticCurveTo(146, 170, 132, 196);
  ctx.stroke();
}

function paintVine(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  seed: number,
): void {
  const bottom = groundY - 88;
  const cx = x + 46;
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(cx, -20);
  ctx.bezierCurveTo(cx + 26, bottom * 0.35, cx - 30, bottom * 0.62, cx + 4, bottom);
  ctx.stroke();
  ctx.strokeStyle = "#1c7a3c";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(cx, -20);
  ctx.bezierCurveTo(cx + 26, bottom * 0.35, cx - 30, bottom * 0.62, cx + 4, bottom);
  ctx.stroke();
  ctx.strokeStyle = "#145c30";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - 10, -20);
  ctx.bezierCurveTo(cx - 24, bottom * 0.4, cx + 10, bottom * 0.7, cx - 8, bottom - 30);
  ctx.stroke();

  const count = 7;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const y = 20 + t * (bottom - 40);
    const side = i % 2 === 0 ? -1 : 1;
    const wave = Math.sin(t * 5 + seed) * 10;
    leaf(ctx, cx + side * 8 + wave, y, side * (0.7 + t * 0.4), 46 + (i % 3) * 8, i % 2 ? LEAF : "#2f9a4e");
  }
  // dangerous bulb near the bottom so the slide gap reads clearly
  blob(ctx, cx + 2, bottom - 6, 16, 14, LEAF_DEEP);
}

export function drawBanana(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rot: number,
  alpha = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(-16, 10);
  ctx.quadraticCurveTo(-2, -20, 18, -4);
  ctx.stroke();
  ctx.strokeStyle = BANANA;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-16, 10);
  ctx.quadraticCurveTo(-2, -20, 18, -4);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 248, 220, 0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-8, 2);
  ctx.quadraticCurveTo(2, -10, 12, -4);
  ctx.stroke();
  ctx.strokeStyle = LEAF_DEEP;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(16, -4);
  ctx.quadraticCurveTo(22, -12, 18, -16);
  ctx.stroke();
  ctx.strokeStyle = BANANA_DEEP;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, 8);
  ctx.lineTo(-18, 14);
  ctx.stroke();
  ctx.restore();
}

export function drawShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  air: number,
  slide: number,
): void {
  ctx.save();
  ctx.fillStyle = "rgba(12, 18, 10, 0.28)";
  ctx.translate(x, y + 4);
  ctx.scale(1.05 + slide * 0.35 - air * 0.35, 0.28);
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export type Bit = {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  grav: number;
  rot: number;
  vr: number;
  kind: "dust" | "spark" | "leaf" | "chip";
};

export function drawBit(ctx: CanvasRenderingContext2D, p: Bit): void {
  const a = Math.max(0, p.life / p.max);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.fillStyle = p.color;
  if (p.kind === "leaf") {
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size * 1.6, p.size * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === "chip") {
    ctx.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
  } else if (p.kind === "spark") {
    ctx.beginPath();
    ctx.arc(0, 0, p.size, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size * (1.4 - a), p.size, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
