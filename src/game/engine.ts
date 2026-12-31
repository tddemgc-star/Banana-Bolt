import { Sfx } from "@/game/audio";
import {
  drawBanana,
  drawBit,
  drawMonkey,
  drawObstacle,
  drawShadow,
  Scenery,
  type Bit,
} from "@/game/art";
import { loadSave, writeSave, type SaveData } from "@/game/save";

export type Phase = "menu" | "playing" | "paused" | "over";

export type Hud = {
  phase: Phase;
  score: number;
  best: number;
  bananas: number;
  combo: number;
  chain: number;
  speed: number;
  meters: number;
  bestCombo: number;
  newBest: boolean;
  muted: boolean;
};

type Kind = "log" | "rock" | "vine";

type Rect = { x: number; y: number; w: number; h: number };

type Obstacle = {
  active: boolean;
  kind: Kind;
  x: number;
  seed: number;
  passed: boolean;
  near: boolean;
  shake: number;
};

type Banana = {
  active: boolean;
  x: number;
  y: number;
  seed: number;
  pop: number;
};

type Floater = {
  active: boolean;
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
};

const GRAVITY = 2600;
const JUMP_V = -1050;
const SLIDE_TIME = 0.56;
const COYOTE = 0.11;
const BUFFER = 0.13;
const CHAIN_WINDOW = 2.15;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function makePool<T>(n: number, create: () => T): T[] {
  return Array.from({ length: n }, create);
}

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private scenery: Scenery;
  private audio = new Sfx();
  private onHud: (hud: Hud) => void;
  private save: SaveData;

  private raf = 0;
  private stopped = false;
  private last = 0;
  private clock = 0;
  private hudAcc = 0;

  private cssW = 1;
  private cssH = 1;
  private dpr = 1;
  private viewW = 1280;
  private viewH = 720;
  private groundY = 576;
  private speedScale = 1;
  private playerX = 280;

  phase: Phase = "menu";
  private score = 0;
  private best: number;
  private bananas = 0;
  private combo = 0;
  private chain = 0;
  private bestCombo = 0;
  private newBest = false;
  private scroll = 0;
  private worldSpeed = 0;
  private time = 0;
  private lastChain = -10;
  private spawned = 0;
  private lastKind: Kind | null = null;
  private spawnTimer = 0.4;
  private didJump = false;
  private didSlide = false;

  private feetY = 0;
  private vy = 0;
  private coyote = 0;
  private jumpBuffer = 0;
  private slideBuffer = 0;
  private slideT = 0;
  private slideVisual = 0;
  private stepLatch = false;
  private squashX = 1;
  private squashY = 1;
  private sqVx = 0;
  private sqVy = 0;
  private runPhase = 0;
  private dead = false;
  private deathT = 0;
  private rot = 0;
  private rotV = 0;
  private deadX = 0;
  private deadVX = 0;
  private hurt = 0;
  private hitstop = 0;
  private trauma = 0;
  private flash = 0;
  private shakeX = 0;
  private shakeY = 0;
  private reduceMotion = false;

  private jumpHeld = false;
  private pointerY = 0;
  private pointerAt = 0;
  private swiped = false;

  private obstacles: Obstacle[];
  private bananasPool: Banana[];
  private bits: Bit[];
  private floaters: Floater[];

  private onKeyDown: (e: KeyboardEvent) => void;
  private onKeyUp: (e: KeyboardEvent) => void;
  private onPointerDown: (e: PointerEvent) => void;
  private onPointerMove: (e: PointerEvent) => void;
  private onPointerUp: (e: PointerEvent) => void;
  private onVisibility: () => void;
  private onResize: () => void;
  private ro: ResizeObserver;

  constructor(canvas: HTMLCanvasElement, onHud: (hud: Hud) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    this.ctx = ctx;
    this.onHud = onHud;
    this.scenery = new Scenery();
    this.save = loadSave();
    this.best = this.save.best;
    this.audio.setMuted(this.save.muted);
    this.reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.obstacles = makePool(18, () => ({
      active: false,
      kind: "log" as Kind,
      x: 0,
      seed: 0,
      passed: false,
      near: false,
      shake: 0,
    }));
    this.bananasPool = makePool(36, () => ({ active: false, x: 0, y: 0, seed: 0, pop: 0 }));
    this.bits = makePool(110, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      max: 1,
      size: 4,
      color: "#fff",
      grav: 0,
      rot: 0,
      vr: 0,
      kind: "dust" as const,
    }));
    this.floaters = makePool(14, () => ({
      active: false,
      x: 0,
      y: 0,
      text: "",
      life: 0,
      color: "#f6f1e3",
    }));

    this.onKeyDown = (e) => this.keyDown(e);
    this.onKeyUp = (e) => this.keyUp(e);
    this.onPointerDown = (e) => this.pointerDown(e);
    this.onPointerMove = (e) => this.pointerMove(e);
    this.onPointerUp = () => {
      this.jumpHeld = false;
    };
    this.onVisibility = () => {
      if (document.hidden && this.phase === "playing") this.pause();
      if (!document.hidden) this.audio.unlock();
    };
    this.onResize = () => this.resize();
    this.ro = new ResizeObserver(() => this.resize());
  }

  start(): void {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("visibilitychange", this.onVisibility);
    window.addEventListener("resize", this.onResize);
    if (this.canvas.parentElement) this.ro.observe(this.canvas.parentElement);
    this.resize();
    this.feetY = this.groundY;
    this.pushHud(true);
    window.__bananaBolt = {
      start: () => this.play(),
      jump: () => this.queueJump(),
      slide: () => this.queueSlide(),
      kill: () => this.kill(),
      state: () => this.debugState(),
    };
    this.last = performance.now();
    const loop = (now: number) => {
      if (this.stopped) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.frame(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy(): void {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerUp);
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.removeEventListener("resize", this.onResize);
    this.ro.disconnect();
    this.audio.stopMusic();
    delete window.__bananaBolt;
  }

  play(): void {
    if (this.phase === "paused") {
      this.phase = "playing";
      this.audio.unlock();
      this.pushHud(true);
      return;
    }
    if (this.phase === "playing") return;
    this.resetRun();
    this.phase = "playing";
    this.audio.unlock();
    this.audio.startMusic();
    this.pushHud(true);
  }

  pause(): void {
    if (this.phase !== "playing") return;
    this.phase = "paused";
    this.pushHud(true);
  }

  toggleMute(): void {
    this.audio.unlock();
    this.save.muted = !this.save.muted;
    this.audio.setMuted(this.save.muted);
    writeSave(this.save);
    this.pushHud(true);
  }

  queueJump(): void {
    this.audio.unlock();
    if (this.phase === "menu" || this.phase === "over") {
      this.play();
      return;
    }
    if (this.phase === "paused") {
      this.play();
      return;
    }
    this.jumpBuffer = BUFFER;
    this.didJump = true;
  }

  queueSlide(): void {
    this.audio.unlock();
    if (this.phase !== "playing") return;
    this.slideBuffer = 0.42;
    this.didSlide = true;
  }

  private kill(): void {
    if (this.phase !== "playing" || this.dead) return;
    this.die(this.playerX + 40);
  }

  private debugState() {
    return {
      phase: this.phase,
      score: Math.floor(this.score),
      feetY: this.feetY,
      groundY: this.groundY,
      vy: this.vy,
      combo: this.combo,
      bananas: this.bananas,
      meters: Math.floor(this.scroll / 64),
      sliding: this.slideT > 0,
      dead: this.dead,
      speed: this.worldSpeed,
    };
  }

  private resetRun(): void {
    this.score = 0;
    this.bananas = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.newBest = false;
    this.scroll = 0;
    this.time = 0;
    this.lastChain = -10;
    this.spawned = 0;
    this.lastKind = null;
    this.spawnTimer = 0.95;
    this.didJump = false;
    this.didSlide = false;
    this.feetY = this.groundY;
    this.vy = 0;
    this.coyote = COYOTE;
    this.jumpBuffer = 0;
    this.slideBuffer = 0;
    this.slideT = 0;
    this.slideVisual = 0;
    this.stepLatch = false;
    this.squashX = 1;
    this.squashY = 1;
    this.sqVx = 0;
    this.sqVy = 0;
    this.dead = false;
    this.deathT = 0;
    this.rot = 0;
    this.rotV = 0;
    this.deadX = 0;
    this.deadVX = 0;
    this.hurt = 0;
    this.hitstop = 0;
    this.trauma = 0;
    this.flash = 0;
    this.worldSpeed = this.targetSpeed();
    for (const o of this.obstacles) o.active = false;
    for (const b of this.bananasPool) b.active = false;
    for (const p of this.bits) p.active = false;
    for (const f of this.floaters) f.active = false;
  }

  private resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    this.cssW = Math.max(1, rect.width);
    this.cssH = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    this.viewH = 720;
    this.viewW = 720 * (this.cssW / this.cssH);
    this.groundY = this.viewH * 0.8;
    this.speedScale = clamp(this.viewW / 1200, 0.4, 1.08);
    this.playerX = clamp(this.viewW * 0.26, 118, 360);
    if (!this.dead && this.feetY >= this.groundY - 2 && this.vy >= 0) this.feetY = this.groundY;
  }

  private keyDown(e: KeyboardEvent): void {
    if (e.repeat) return;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "ArrowDown") e.preventDefault();
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      this.jumpHeld = true;
      this.queueJump();
    } else if (e.code === "ArrowDown" || e.code === "KeyS") {
      this.queueSlide();
    } else if (e.code === "KeyP" || e.code === "Escape") {
      if (this.phase === "playing") this.pause();
      else if (this.phase === "paused") this.play();
    } else if (e.code === "KeyM") {
      this.toggleMute();
    } else if (e.code === "Enter") {
      if (this.phase !== "playing") this.play();
    }
  }

  private keyUp(e: KeyboardEvent): void {
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") this.jumpHeld = false;
  }

  private pointerDown(e: PointerEvent): void {
    if (e.button !== 0) return;
    this.pointerY = e.clientY;
    this.pointerAt = performance.now();
    this.swiped = false;
    this.jumpHeld = true;
    if (this.phase !== "playing") {
      const hoppingStart = this.phase === "menu" || this.phase === "over";
      this.play();
      if (hoppingStart && this.phase === "playing") this.jumpBuffer = BUFFER;
      return;
    }
    this.queueJump();
  }

  private pointerMove(e: PointerEvent): void {
    if (!this.jumpHeld || this.swiped || this.phase !== "playing") return;
    const dy = e.clientY - this.pointerY;
    if (dy > 46 && performance.now() - this.pointerAt < 260) {
      this.swiped = true;
      if (this.feetY > this.groundY - 18) {
        this.vy = Math.max(0, this.vy);
        this.feetY = this.groundY;
        this.jumpBuffer = 0;
        this.queueSlide();
      }
    }
  }

  private frame(realDt: number): void {
    if (this.phase === "paused") {
      this.draw();
      return;
    }

    const simDt = this.hitstop > 0 ? 0 : realDt;
    if (this.hitstop > 0) this.hitstop = Math.max(0, this.hitstop - realDt);
    this.clock += realDt;
    this.hurt = Math.max(0, this.hurt - realDt * 3.2);
    this.flash = Math.max(0, this.flash - realDt * 3.4);
    if (!this.reduceMotion) this.trauma = Math.max(0, this.trauma - realDt * 1.7);
    else this.trauma = 0;
    const mag = this.trauma * this.trauma;
    this.shakeX = Math.sin(this.clock * 53) * 16 * mag;
    this.shakeY = Math.cos(this.clock * 41) * 11 * mag;

    this.spring(simDt);

    if (this.phase === "menu") {
      this.scroll += 110 * this.speedScale * simDt;
      this.runPhase += simDt * 8;
      this.slideVisual += (0 - this.slideVisual) * (1 - Math.exp(-14 * simDt));
      this.stepBits(simDt, 80);
      this.ambient(simDt);
      this.draw();
      return;
    }

    this.time += simDt;
    const playing = this.phase === "playing" && !this.dead;
    if (playing) {
      this.worldSpeed = this.targetSpeed();
      this.score += this.worldSpeed * simDt * 0.045 * (1 + Math.min(this.combo, 10) * 0.1);
      if (this.combo > 0 && this.time - this.lastChain > CHAIN_WINDOW) {
        this.combo = 0;
        this.chain += 1;
      }
    } else if (this.dead) {
      this.worldSpeed = Math.max(0, this.worldSpeed - simDt * 1500);
      this.deathT += simDt;
      if (this.deathT > 0.95 && this.phase === "playing") this.finish();
    }

    this.scroll += this.worldSpeed * simDt;
    this.audio.tick(simDt, this.speed01());

    if (playing) this.control(simDt);
    this.movePlayer(simDt);
    this.moveWorld(simDt);
    if (playing) {
      this.collide(simDt);
      this.spawnTimer -= simDt;
      if (this.spawnTimer <= 0) this.spawnPattern();
    }
    this.stepBits(simDt, this.worldSpeed);
    this.ambient(simDt);
    this.draw();
    this.hudAcc += realDt;
    if (this.hudAcc > 0.1) {
      this.hudAcc = 0;
      this.pushHud(false);
    }
  }

  private spring(dt: number): void {
    if (dt <= 0) return;
    const damp = 9;
    const k = 86;
    this.sqVy += (1 - this.squashY) * k * dt;
    this.sqVy *= Math.exp(-damp * dt);
    this.squashY += this.sqVy * dt;
    this.sqVx += (1 - this.squashX) * k * dt;
    this.sqVx *= Math.exp(-damp * dt);
    this.squashX += this.sqVx * dt;
    this.squashX = clamp(this.squashX, 0.55, 1.55);
    this.squashY = clamp(this.squashY, 0.55, 1.55);
  }

  private speed01(): number {
    const base = 440 * this.speedScale;
    const max = 900 * this.speedScale;
    if (max <= base) return 0;
    return clamp((this.worldSpeed - base) / (max - base), 0, 1);
  }

  private difficulty(): number {
    const meters = this.scroll / 64;
    const t = clamp(meters / 420, 0, 1);
    return t * t * (3 - 2 * t);
  }

  private targetSpeed(): number {
    return lerp(440, 900, this.difficulty()) * this.speedScale;
  }

  private control(dt: number): void {
    const grounded = this.feetY >= this.groundY - 0.5 && this.vy >= 0;
    if (grounded) this.coyote = COYOTE;
    else this.coyote = Math.max(0, this.coyote - dt);

    if (this.jumpBuffer > 0) {
      this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
      if ((this.coyote > 0 || grounded) && this.slideT <= 0) this.startJump();
    }
    const groundedNow = this.feetY >= this.groundY - 0.5 && this.vy >= 0;
    if (this.slideBuffer > 0) {
      this.slideBuffer = Math.max(0, this.slideBuffer - dt);
      if (groundedNow && this.slideT <= 0 && this.vy >= 0) this.startSlide();
    }
    if (this.slideT > 0) this.slideT = Math.max(0, this.slideT - dt);
    const slideTarget = this.slideT > 0 ? 1 : 0;
    this.slideVisual += (slideTarget - this.slideVisual) * (1 - Math.exp(-16 * dt));

    const moving = groundedNow && this.slideT <= 0 && !this.dead;
    this.runPhase += dt * (moving ? 9 + this.worldSpeed / 180 : 3);
    const stepping = Math.sin(this.runPhase);
    if (moving && stepping > 0.9) {
      if (!this.stepLatch) {
        this.stepLatch = true;
        this.puff(this.playerX - 8, this.groundY, 3, "#d9c4a0", "dust");
      }
    } else if (stepping < 0.2) this.stepLatch = false;
  }

  private startJump(): void {
    this.vy = JUMP_V;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.slideBuffer = 0;
    this.slideT = 0;
    this.feetY = Math.min(this.feetY, this.groundY - 0.5);
    this.squashY = 1.26;
    this.squashX = 0.8;
    this.sqVy = 0;
    this.sqVx = 0;
    this.audio.jump();
    this.puff(this.playerX, this.groundY, 6, "#e7d3a8", "dust");
  }

  private startSlide(): void {
    this.slideT = SLIDE_TIME;
    this.slideBuffer = 0;
    this.squashY = 0.72;
    this.squashX = 1.28;
    this.sqVy = 0;
    this.sqVx = 0;
    this.audio.slide();
    this.puff(this.playerX + 20, this.groundY, 8, "#c4a574", "dust");
  }

  private movePlayer(dt: number): void {
    if (dt <= 0) return;
    if (this.dead) {
      this.vy += GRAVITY * dt;
      this.feetY += this.vy * dt;
      this.rot += this.rotV * dt;
      this.deadX += this.deadVX * dt;
      this.deadVX *= Math.exp(-1.4 * dt);
      if (this.feetY >= this.groundY && this.vy > 0) {
        this.feetY = this.groundY;
        this.vy *= -0.36;
        this.rotV *= 0.65;
        if (Math.abs(this.vy) < 90) this.vy = 0;
        this.squashY = 0.66;
        this.squashX = 1.34;
        this.puff(this.playerX + this.deadX, this.groundY, 8, "#d7c4a2", "dust");
      }
      return;
    }

    const wasGrounded = this.feetY >= this.groundY - 0.5 && this.vy >= 0;
    this.vy += GRAVITY * dt;
    if (this.vy > 1600) this.vy = 1600;
    this.feetY += this.vy * dt;
    if (this.feetY >= this.groundY) {
      const impact = this.vy;
      this.feetY = this.groundY;
      this.vy = 0;
      if (!wasGrounded && impact > 80) {
        this.squashY = clamp(0.8 - impact / 4200, 0.58, 0.82);
        this.squashX = clamp(1.7 - this.squashY, 1.05, 1.42);
        this.sqVy = 0;
        this.sqVx = 0;
        this.puff(this.playerX, this.groundY, impact > 500 ? 10 : 6, "#e7d3a8", "dust");
        if (impact > 280) {
          this.audio.land();
          this.trauma = Math.min(1, this.trauma + (this.reduceMotion ? 0 : 0.12));
        }
        if (this.slideBuffer > 0) this.startSlide();
      }
    }
  }

  private moveWorld(dt: number): void {
    if (dt <= 0) return;
    const dx = this.worldSpeed * dt;
    for (const o of this.obstacles) {
      if (!o.active) continue;
      o.x -= dx;
      if (o.shake > 0) o.shake = Math.max(0, o.shake - dt * 2.4);
      if (o.x < -240) o.active = false;
    }
    for (const b of this.bananasPool) {
      if (!b.active) continue;
      b.x -= dx;
      if (b.pop > 0) {
        b.pop += dt;
        if (b.pop > 0.28) b.active = false;
      }
      if (b.x < -80) b.active = false;
    }
    for (const f of this.floaters) {
      if (!f.active) continue;
      f.life -= dt;
      f.y -= 46 * dt;
      if (f.life <= 0) f.active = false;
    }
  }

  private playerBox(): Rect {
    if (this.slideT > 0 && this.feetY >= this.groundY - 1) {
      return { x: this.playerX - 18, y: this.groundY - 46, w: 120, h: 44 };
    }
    const airborne = this.feetY < this.groundY - 1;
    const h = airborne ? 96 : 108;
    return { x: this.playerX - 24, y: this.feetY - h, w: 48, h };
  }

  private boxFor(o: Obstacle): Rect {
    if (o.kind === "log") return { x: o.x, y: this.groundY - 64, w: 146, h: 64 };
    if (o.kind === "rock") return { x: o.x, y: this.groundY - 102, w: 112, h: 102 };
    return { x: o.x + 18, y: 0, w: 54, h: this.groundY - 90 };
  }

  private collide(dt: number): void {
    const moved = this.worldSpeed * dt;
    const pb = this.playerBox();
    for (const o of this.obstacles) {
      if (!o.active) continue;
      const ob = this.boxFor(o);
      const swept: Rect = { x: ob.x, y: ob.y, w: ob.w + moved, h: ob.h };
      if (hit(pb, swept)) {
        this.die(ob.x + ob.w * 0.5);
        o.shake = 1;
        return;
      }
      if (!o.passed && ob.x + ob.w < pb.x) {
        o.passed = true;
        const gap =
          pb.y > ob.y + ob.h ? pb.y - (ob.y + ob.h) : ob.y > pb.y + pb.h ? ob.y - (pb.y + pb.h) : 0;
        if (!o.near && gap < 38) {
          o.near = true;
          this.nearMiss(ob.x);
        }
      }
    }
    for (const b of this.bananasPool) {
      if (!b.active || b.pop > 0) continue;
      const reach: Rect = { x: b.x - 20, y: b.y - 20, w: 40 + moved, h: 40 };
      if (hit(pb, reach)) this.collect(b);
    }
  }

  private die(atX: number): void {
    if (this.dead) return;
    this.dead = true;
    this.vy = -760;
    this.rotV = (Math.random() < 0.5 ? -1 : 1) * 8;
    this.deadVX = -90;
    this.hitstop = 0.075;
    this.hurt = 1;
    this.flash = 1;
    this.trauma = this.reduceMotion ? 0 : 0.92;
    this.slideT = 0;
    this.audio.stopMusic();
    this.audio.hit();
    this.burst(atX, this.feetY - 40, 18);
    this.floaterAt(this.playerX, this.feetY - 130, "OOF", "#f6f1e3");
  }

  private finish(): void {
    const finalScore = Math.floor(this.score);
    this.newBest = finalScore > this.best;
    if (this.newBest) {
      this.best = finalScore;
      this.burst(this.playerX, this.groundY - 80, 22);
    }
    if (this.bananas > this.save.bestBananas) this.save.bestBananas = this.bananas;
    this.save.best = this.best;
    this.save.runs += 1;
    writeSave(this.save);
    this.phase = "over";
    this.pushHud(true);
  }

  private nearMiss(x: number): void {
    this.chainUp(25, "CLOSE");
    this.audio.near();
    this.trauma = Math.min(1, this.trauma + (this.reduceMotion ? 0 : 0.18));
    this.floaterAt(x, this.groundY - 130, "CLOSE", "#f0c14b");
  }

  private collect(b: Banana): void {
    b.pop = 0.001;
    this.bananas += 1;
    this.chainUp(10, "banana");
    this.audio.banana(this.combo);
    this.puff(b.x, b.y, 8, "#f0c14b", "spark");
    this.floaterAt(b.x, b.y - 20, `+${10 * this.combo}`, "#f0c14b");
  }

  private chainUp(points: number, _why: string): void {
    if (this.time - this.lastChain > CHAIN_WINDOW) this.combo = 0;
    this.combo += 1;
    this.chain += 1;
    this.lastChain = this.time;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    this.score += points * this.combo;
  }

  private spawnPattern(): void {
    const diff = this.difficulty();
    const gapT = lerp(1.72, 0.86, diff);
    let kind = this.pickKind(diff);
    if (this.spawned === 0) kind = "log";
    const x = this.viewW + 80;
    this.spawnOne(kind, x);
    let extra = 0;
    if (diff > 0.42 && kind !== "vine" && Math.random() < 0.34 + diff * 0.25) {
      extra = 1.18;
      const second: Kind = Math.random() < 0.55 ? "log" : "rock";
      this.spawnOne(second, x + this.worldSpeed * extra + 150);
    }
    // Density climbs, but every pair still leaves a reachable beat.
    this.spawnTimer = gapT + extra;
  }

  private pickKind(diff: number): Kind {
    const vineP = this.lastKind === "vine" ? 0.16 : lerp(0.24, 0.44, diff);
    const r = Math.random();
    if (r < vineP) return "vine";
    if (r < vineP + lerp(0.5, 0.28, diff)) return "log";
    return "rock";
  }

  private spawnOne(kind: Kind, x: number): void {
    const o = this.obstacles.find((item) => !item.active);
    if (!o) return;
    o.active = true;
    o.kind = kind;
    o.x = x;
    o.seed = Math.random() * 10;
    o.passed = false;
    o.near = false;
    o.shake = 0;
    this.lastKind = kind;
    this.spawned += 1;
    const box = this.boxFor(o);
    if (kind === "vine") {
      for (let i = 0; i < 3; i++) this.spawnBanana(o.x + 8 + i * 52, this.groundY - 36);
    } else if (Math.random() < 0.72) {
      for (let i = 0; i < 3; i++) {
        const y = this.groundY - box.h - 64 - Math.sin((i / 2) * Math.PI) * 26;
        this.spawnBanana(o.x + i * 48, y);
      }
      this.spawnBanana(o.x + box.w + 46, this.groundY - 36);
    } else {
      for (let i = 0; i < 3; i++) this.spawnBanana(o.x + box.w + 30 + i * 46, this.groundY - 36);
    }
  }

  private spawnBanana(x: number, y: number): void {
    const b = this.bananasPool.find((item) => !item.active);
    if (!b) return;
    b.active = true;
    b.x = x;
    b.y = y;
    b.seed = Math.random() * 6;
    b.pop = 0;
  }

  private puff(x: number, y: number, n: number, color: string, kind: Bit["kind"]): void {
    for (let i = 0; i < n; i++) {
      this.bit(x, y, (Math.random() - 0.5) * 180, -40 - Math.random() * 160, 0.35 + Math.random() * 0.25, 4 + Math.random() * 4, color, kind, 400);
    }
  }

  private burst(x: number, y: number, n: number): void {
    const colors = ["#f0c14b", "#f6f1e3", "#d84a3a", "#3eaa58", "#e0a15a"];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 80 + Math.random() * 320;
      this.bit(
        x,
        y,
        Math.cos(a) * s,
        Math.sin(a) * s - 80,
        0.45 + Math.random() * 0.35,
        4 + Math.random() * 5,
        colors[i % colors.length] ?? "#f0c14b",
        i % 3 === 0 ? "leaf" : i % 3 === 1 ? "chip" : "spark",
        700,
      );
    }
  }

  private bit(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    color: string,
    kind: Bit["kind"],
    grav: number,
  ): void {
    const p = this.bits.find((item) => !item.active);
    if (!p) return;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.max = life;
    p.size = size;
    p.color = color;
    p.kind = kind;
    p.grav = grav;
    p.rot = Math.random() * 6;
    p.vr = (Math.random() - 0.5) * 8;
  }

  private stepBits(dt: number, drift: number): void {
    if (dt <= 0) return;
    for (const p of this.bits) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.grav * dt;
      p.x += (p.vx - drift) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  private ambient(dt: number): void {
    if (dt <= 0 || Math.random() > dt * 2.2) return;
    this.bit(
      this.viewW + 20,
      40 + Math.random() * (this.groundY - 80),
      -20,
      20 + Math.random() * 30,
      4,
      4 + Math.random() * 3,
      Math.random() > 0.5 ? "#2f9a4e" : "#3eaa58",
      "leaf",
      0,
    );
  }

  private floaterAt(x: number, y: number, text: string, color: string): void {
    const f = this.floaters.find((item) => !item.active);
    if (!f) return;
    f.active = true;
    f.x = x;
    f.y = y;
    f.text = text;
    f.life = 0.7;
    f.color = color;
  }

  private draw(): void {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#07140f";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    const scale = this.dpr * (this.cssW / this.viewW);
    ctx.setTransform(scale, 0, 0, scale, scale * this.shakeX, scale * this.shakeY);

    this.scenery.draw(ctx, this.scroll, this.viewW, this.viewH, this.groundY);

    if (this.speed01() > 0.62 && this.phase === "playing") {
      ctx.fillStyle = "rgba(246, 241, 227, 0.14)";
      for (let i = 0; i < 6; i++) {
        const y = ((i * 97 + this.clock * 220) % (this.groundY - 40));
        const x = (this.viewW - ((this.clock * this.worldSpeed * 0.35 + i * 180) % (this.viewW + 160)));
        ctx.fillRect(x, y, 50 + this.speed01() * 70, 2);
      }
    }

    for (const b of this.bananasPool) {
      if (!b.active) continue;
      const pop = b.pop > 0 ? b.pop : 0;
      const bob = Math.sin(this.clock * 4 + b.seed) * 6;
      drawBanana(
        ctx,
        b.x,
        b.y + bob,
        1.15 + pop * 2.2,
        Math.sin(this.clock * 2 + b.seed) * 0.35,
        pop > 0 ? Math.max(0, 1 - pop * 3.4) : 1,
      );
    }

    for (const o of this.obstacles) {
      if (!o.active) continue;
      drawObstacle(ctx, o.kind, o.seed, o.x, this.groundY, o.shake);
      this.drawHint(ctx, o);
    }

    const air = clamp((this.groundY - this.feetY) / 160, 0, 1);
    drawShadow(ctx, this.playerX + this.deadX, this.groundY, air, this.slideVisual);
    ctx.save();
    ctx.translate(this.playerX + this.deadX, this.feetY);
    if (this.dead) ctx.rotate(this.rot);
    const vStretch = clamp(-this.vy / 2400, -0.08, 0.16);
    drawMonkey(ctx, {
      phase: this.runPhase,
      air,
      slide: this.slideVisual,
      squashX: this.squashX - vStretch * 0.4,
      squashY: this.squashY + vStretch,
      hurt: this.hurt,
      dead: this.dead,
      blink: !this.dead && this.clock % 3.6 < 0.12,
    });
    ctx.restore();

    for (const p of this.bits) if (p.active) drawBit(ctx, p);

    ctx.textAlign = "center";
    ctx.font = "800 28px Baloo 2, Liberation Sans, sans-serif";
    for (const f of this.floaters) {
      if (!f.active) continue;
      const k = 1 - f.life / 0.7;
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.fillStyle = "#24160e";
      ctx.fillText(f.text, f.x + 2, f.y + 2);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - k * 4);
      ctx.globalAlpha = 1;
    }

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(246, 241, 227, ${this.flash * 0.38})`;
      ctx.fillRect(-20, -20, this.viewW + 40, this.viewH + 40);
    }

    const vignette = ctx.createRadialGradient(
      this.viewW * 0.5,
      this.viewH * 0.55,
      this.viewW * 0.2,
      this.viewW * 0.5,
      this.viewH * 0.5,
      this.viewW * 0.72,
    );
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(4, 12, 8, 0.38)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
  }

  private drawHint(ctx: CanvasRenderingContext2D, o: Obstacle): void {
    let label = "";
    if (o.kind === "vine" && !this.didSlide && this.spawned < 4) label = "SLIDE";
    else if (o.kind !== "vine" && !this.didJump && this.spawned < 3) label = "JUMP";
    if (!label) return;
    const bob = Math.sin(this.clock * 5) * 6;
    const x = o.x + 50;
    const y = o.kind === "vine" ? this.groundY - 150 + bob : this.groundY - 150 + bob;
    ctx.save();
    ctx.fillStyle = "rgba(16, 38, 26, 0.78)";
    ctx.beginPath();
    ctx.roundRect(x - 42, y - 22, 84, 32, 16);
    ctx.fill();
    ctx.fillStyle = "#f0c14b";
    ctx.font = "800 16px Baloo 2, Liberation Sans, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x, y);
    ctx.restore();
  }

  private pushHud(_force: boolean): void {
    this.onHud({
      phase: this.phase,
      score: Math.floor(this.score),
      best: this.best,
      bananas: this.bananas,
      combo: this.combo,
      chain: this.chain,
      speed: this.phase === "playing" ? this.speed01() : 0,
      meters: Math.floor(this.scroll / 64),
      bestCombo: this.bestCombo,
      newBest: this.newBest,
      muted: this.save.muted,
    });
  }
}

function hit(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

declare global {
  interface Window {
    __bananaBolt?: {
      start: () => void;
      jump: () => void;
      slide: () => void;
      kill: () => void;
      state: () => {
        phase: Phase;
        score: number;
        feetY: number;
        groundY: number;
        vy: number;
        combo: number;
        bananas: number;
        meters: number;
        sliding: boolean;
        dead: boolean;
        speed: number;
      };
    };
  }
}
