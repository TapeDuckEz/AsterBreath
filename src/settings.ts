export type ThemeId = "orbit" | "nebula" | "constellation";
export type PaceId = "slow" | "standard" | "fast";
export type HoldMode = "manual" | "timed";
export type Settings = {
  theme: ThemeId;
  animation: ThemeId;
  pace: PaceId;
  rounds: number | null;
  breaths: number;
  holdMode: HoldMode;
  holdSeconds: number;
  haptics: boolean;
};
export const THEMES = {
  orbit: { title: "Орбита", caption: "Светящиеся кольца", bg: "#0B1725", panel: "#152C3C", panelAlt: "#1C3849", border: "#31566E", primary: "#52D8C8", secondary: "#92B6FF", text: "#EAF6F8", muted: "#A7BBC7", onPrimary: "#082025", glow: "#2B70A5" },
  nebula: { title: "Туманность", caption: "Органическое свечение", bg: "#190D2C", panel: "#2E2045", panelAlt: "#422A59", border: "#755383", primary: "#E6A7FF", secondary: "#B5B2FF", text: "#FAF2FF", muted: "#D0B9DF", onPrimary: "#261236", glow: "#8752B6" },
  constellation: { title: "Созвездие", caption: "Геометрия звёзд", bg: "#081E25", panel: "#14373B", panelAlt: "#1B494A", border: "#35666A", primary: "#68E7C3", secondary: "#8AC6FF", text: "#ECFAF6", muted: "#ACCBC8", onPrimary: "#082B28", glow: "#178B8C" }
} as const;
export type Theme = typeof THEMES[ThemeId];
// UI tempos, not a medical prescription or fixed timing of the original method.
export const PACES = {
  slow: { label: "Медленно", inhaleMs: 4000, exhaleMs: 5000 },
  standard: { label: "Средне", inhaleMs: 3000, exhaleMs: 4000 },
  fast: { label: "Быстро", inhaleMs: 1500, exhaleMs: 2500 }
} as const;
export const BOUNDS = { rounds: [1, 99], breaths: [1, 40], holdSeconds: [1, 60] } as const;
export const DEFAULT_SETTINGS: Settings = {
  theme: "orbit", animation: "orbit", pace: "standard", rounds: 3, breaths: 30,
  holdMode: "manual", holdSeconds: 30, haptics: true,
};
function validKey<T extends string>(value: unknown, keys: readonly T[], fallback: T): T {
  return typeof value === "string" && keys.includes(value as T) ? value as T : fallback;
}
export function parseInteger(text: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const n = Number(text);
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
}
function bounded(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max ? value : fallback;
}
export function normalizeSettings(value: unknown): Settings {
  const x = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const d = DEFAULT_SETTINGS;
  return {
    theme: validKey(x.theme, ["orbit", "nebula", "constellation"], d.theme),
    animation: validKey(x.animation, ["orbit", "nebula", "constellation"], d.animation),
    pace: validKey(x.pace, ["slow", "standard", "fast"], d.pace),
    rounds: x.rounds === null ? null : bounded(x.rounds, ...BOUNDS.rounds, d.rounds!),
    breaths: bounded(x.breaths, ...BOUNDS.breaths, d.breaths),
    holdMode: validKey(x.holdMode, ["manual", "timed"], d.holdMode),
    holdSeconds: bounded(x.holdSeconds, ...BOUNDS.holdSeconds, d.holdSeconds),
    haptics: typeof x.haptics === "boolean" ? x.haptics : d.haptics,
  };
}
