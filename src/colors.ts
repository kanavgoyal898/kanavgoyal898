export type Theme = "dark" | "light";

// The colors of the portfolio, from its app/globals.css.
export const THEMES = {
  dark: {
    accent: "#7aad5a",
    border: "#3a3631",
    foreground: "#f0ede8",
    muted: "#9a958c",
    other: "#8c8880",
    secondary: "#252320",
  },
  light: {
    accent: "#3d6b2a",
    border: "#dcd7d0",
    foreground: "#181818",
    muted: "#666660",
    other: "#8c8880",
    secondary: "#f0ede8",
  },
};
export const THEME_NAMES = ["dark", "light"] as const;
const HUE_SEED = 31;

export function hash(text: string, seed = HUE_SEED) {
  let value = 0;
  for (const character of text) {
    value = Math.imul(seed, value) + character.charCodeAt(0);
  }
  return Math.abs(value);
}
