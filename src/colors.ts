export type Theme = "dark" | "light";

// The colors of the portfolio, from its app/globals.css.
export const THEMES = {
  dark: {
    accent: "#7aad5a",
    foreground: "#f0ede8",
    muted: "#9a958c",
    secondary: "#252320",
  },
  light: {
    accent: "#3d6b2a",
    foreground: "#181818",
    muted: "#666660",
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
