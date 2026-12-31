const KEY = "banana-bolt-v1";
const VERSION = 1;

export type SaveData = {
  version: number;
  best: number;
  bestBananas: number;
  runs: number;
  muted: boolean;
};

const DEFAULTS: SaveData = {
  version: VERSION,
  best: 0,
  bestBananas: 0,
  runs: 0,
  muted: false,
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const best = Number(parsed.best);
    const bestBananas = Number(parsed.bestBananas);
    const runs = Number(parsed.runs);
    return {
      version: VERSION,
      best: Number.isFinite(best) && best > 0 ? Math.floor(best) : 0,
      bestBananas: Number.isFinite(bestBananas) && bestBananas > 0 ? Math.floor(bestBananas) : 0,
      runs: Number.isFinite(runs) && runs > 0 ? Math.floor(runs) : 0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function writeSave(data: SaveData): void {
  try {
    const next: SaveData = { ...DEFAULTS, ...data, version: VERSION };
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode or a full quota: keep the score in memory for this session.
  }
}
