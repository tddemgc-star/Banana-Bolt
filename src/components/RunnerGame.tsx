import { useEffect, useRef, useState } from "react";
import { Game, type Hud } from "@/game/engine";

const initialHud: Hud = {
  phase: "menu",
  score: 0,
  best: 0,
  bananas: 0,
  combo: 0,
  chain: 0,
  speed: 0,
  meters: 0,
  bestCombo: 0,
  newBest: false,
  muted: false,
};

function Stat({ label, value, accent = false }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#10261a]/75 px-3 py-2 shadow-lg backdrop-blur-sm sm:px-4">
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#b7cbb0] sm:text-xs">{label}</div>
      <div className={`font-display text-xl font-extrabold leading-tight sm:text-2xl ${accent ? "text-[#f0c14b]" : "text-[#f6f1e3]"}`}>{value}</div>
    </div>
  );
}

export function RunnerGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [hud, setHud] = useState<Hud>(initialHud);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new Game(canvas, setHud);
    gameRef.current = game;
    game.start();
    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, []);

  const playing = hud.phase === "playing";
  const showOverlay = hud.phase !== "playing";

  return (
    <main className="flex min-h-[100svh] w-full items-center justify-center bg-[#10261a] p-2 text-[#f6f1e3] sm:p-5">
      <section className="relative flex h-[min(94svh,900px)] min-h-[520px] w-full max-w-[1440px] flex-col overflow-hidden rounded-[26px] border border-[#b7cbb0]/15 bg-[#173524] shadow-[0_24px_90px_rgba(0,0,0,.42)] sm:rounded-[32px]">
        <header className="z-10 flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#10261a]/80 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f0c14b] text-2xl shadow-[0_4px_0_#8a6210]">🍌</div>
            <div className="min-w-0">
              <div className="font-display text-xl font-extrabold leading-none tracking-wide sm:text-2xl">BANANA BOLT</div>
              <div className="mt-1 hidden text-[10px] font-semibold uppercase tracking-[0.2em] text-[#b7cbb0] sm:block">The great jungle getaway</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden text-right sm:block">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#b7cbb0]">Personal best</div>
              <div className="font-display text-lg font-extrabold text-[#f0c14b]">{hud.best.toLocaleString()}</div>
            </div>
            <button
              type="button"
              onClick={() => gameRef.current?.toggleMute()}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-bold transition hover:bg-white/10"
              aria-label={hud.muted ? "Turn sound on" : "Mute sound"}
            >{hud.muted ? "🔇" : "🔊"}</button>
            {playing && (
              <button type="button" onClick={() => gameRef.current?.pause()} className="rounded-xl bg-[#f0c14b] px-3 py-2 text-sm font-extrabold text-[#10261a] shadow-[0_3px_0_#8a6210] transition active:translate-y-0.5 active:shadow-none">Ⅱ Pause</button>
            )}
          </div>
        </header>

        <div className="relative min-h-0 flex-1 bg-[#07140f]">
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-pan-y" aria-label="Banana Bolt endless runner game" />

          <div className="pointer-events-none absolute left-3 right-3 top-3 z-[2] flex items-start justify-between gap-2 sm:left-5 sm:right-5 sm:top-5">
            <div className="flex gap-2">
              <Stat label="Score" value={hud.score.toLocaleString()} accent />
              <Stat label="Bananas" value={`🍌 ${hud.bananas}`} />
            </div>
            <div className="flex gap-2">
              {hud.combo > 1 && <Stat label="Combo" value={`×${hud.combo}`} accent />}
              <div className="hidden sm:block"><Stat label="Best" value={hud.best.toLocaleString()} /></div>
            </div>
          </div>

          {showOverlay && (
            <div className="absolute inset-0 z-[5] flex items-center justify-center bg-[#07140f]/35 p-4 backdrop-blur-[2px]">
              <div className="ticket w-full max-w-[430px] rounded-[28px] border border-[#f0c14b]/30 bg-[#10261a]/95 p-6 text-center shadow-2xl sm:p-8">
                <div className="mb-3 text-5xl">{hud.phase === "over" ? "🙈" : hud.phase === "paused" ? "⏸️" : "🐒"}</div>
                <p className="mb-1 text-xs font-extrabold uppercase tracking-[0.25em] text-[#f0c14b]">{hud.phase === "over" ? "Run complete" : hud.phase === "paused" ? "Take a breather" : "Ready, set, swing!"}</p>
                <h1 className="font-display text-4xl font-extrabold leading-none sm:text-5xl">{hud.phase === "over" ? "OOPS!" : hud.phase === "paused" ? "PAUSED" : "BANANA BOLT"}</h1>
                <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-[#b7cbb0]">
                  {hud.phase === "over" ? "The jungle got the better of you. Shake it off and go for a new high score!" : hud.phase === "paused" ? "Your jungle adventure is on hold. Ready when you are." : "Dash through the jungle, leap over logs, duck the vines and grab every banana you can."}
                </p>
                {(hud.phase === "over" || hud.phase === "paused") && (
                  <div className="my-5 grid grid-cols-2 gap-2">
                    <div className="rounded-2xl bg-white/5 p-3"><div className="text-[10px] font-bold uppercase tracking-widest text-[#b7cbb0]">Your score</div><div className="font-display text-2xl font-extrabold text-[#f0c14b]">{hud.score.toLocaleString()}</div></div>
                    <div className="rounded-2xl bg-white/5 p-3"><div className="text-[10px] font-bold uppercase tracking-widest text-[#b7cbb0]">Bananas</div><div className="font-display text-2xl font-extrabold">{hud.bananas} 🍌</div></div>
                  </div>
                )}
                <button type="button" onClick={() => gameRef.current?.play()} className="chunky mt-5 w-full rounded-2xl bg-[#f0c14b] px-6 py-4 font-display text-xl font-extrabold text-[#10261a] transition hover:brightness-105">
                  {hud.phase === "over" ? "RUN AGAIN  ↻" : hud.phase === "paused" ? "RESUME RUN  ▶" : "START RUN  ▶"}
                </button>
                <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2 text-[11px] font-semibold text-[#b7cbb0]">
                  <span>⬆ SPACE / TAP TO JUMP</span><span>⬇ DOWN / SWIPE TO SLIDE</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <footer className="touch-bar z-10 flex shrink-0 items-center justify-between gap-3 border-t border-white/10 bg-[#10261a] px-4 py-3 sm:px-6">
          <div className="hidden text-xs font-semibold text-[#b7cbb0] sm:block">Jump the logs. Slide the vines. Collect bananas.</div>
          <div className="flex w-full items-center justify-center gap-3 sm:w-auto sm:justify-end">
            <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => gameRef.current?.queueSlide()} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 text-sm font-extrabold transition hover:bg-white/10 active:scale-[.98] sm:min-w-36 sm:flex-none">⬇ <span>SLIDE</span></button>
            <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => gameRef.current?.queueJump()} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#f0c14b] px-5 text-sm font-extrabold text-[#10261a] shadow-[0_4px_0_#8a6210] transition hover:brightness-105 active:translate-y-1 active:shadow-none sm:min-w-36 sm:flex-none">⬆ <span>JUMP</span></button>
          </div>
        </footer>
      </section>
    </main>
  );
}
