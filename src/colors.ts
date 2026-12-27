export type Theme = "dark" | "light";

// The colors of the portfolio, from its app/globals.css.
export const THEMES = {
  dark: {
    accent: "#7aad5a",
    background: "#34302b",
    border: "#3a3631",
    foreground: "#f0ede8",
    muted: "#9a958c",
    other: "#8c8880",
    repositories: ["#007613", "#bb8d1c", "#5055d3", "#bb3285", "#33a5be"],
    secondary: "#252320",
    success: "#34d399",
  },
  light: {
    accent: "#3d6b2a",
    background: "#ffffff",
    border: "#dcd7d0",
    foreground: "#181818",
    muted: "#666660",
    other: "#8c8880",
    repositories: ["#3c5e18", "#b48710", "#204ec3", "#8c0779", "#aa76c8"],
    secondary: "#f0ede8",
    success: "#10b981",
  },
};
export const THEME_NAMES = ["dark", "light"] as const;
/** Text on a seeded color, which is light in both themes. */
export const INK = { soft: "#33323a", strong: "#0c0c10" };

// From the portfolio's lib/component-config.ts, so an item has the same color in both places.
const PROFILES = {
  card: { lightness: [72, 10], saturation: [42, 24], seed: 29, shift: 3 },
  milestone: { lightness: [48, 16], saturation: [52, 28], seed: 23, shift: 3 },
};
const HUE_SEED = 31;
const HUE_MULTIPLIER = 135;

export function hash(text: string, seed = HUE_SEED) {
  let value = 0;
  for (const character of text) {
    value = Math.imul(seed, value) + character.charCodeAt(0);
  }
  return Math.abs(value);
}

export function getSeededColor(key: string, profile: keyof typeof PROFILES) {
  const { lightness, saturation, seed, shift } = PROFILES[profile];
  const value = hash(key, seed);
  const hue = (hash(key) * HUE_MULTIPLIER) % 360;

  return `hsl(${hue} ${saturation[0] + (value % saturation[1])}% ${lightness[0] + ((value >> shift) % lightness[1])}%)`;
}
