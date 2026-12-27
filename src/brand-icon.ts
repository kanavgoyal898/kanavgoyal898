const ICON_BASE_URL = "https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.2/svgs";
const DEFAULT_FOLDER = "solid";
const STYLE_FOLDERS: Record<string, string> = {
  fa: "solid",
  "fa-brands": "brands",
  "fa-regular": "regular",
  "fa-solid": "solid",
  fab: "brands",
  far: "regular",
  fas: "solid",
};
const ICON_NAME = /^fa-([a-z0-9-]+)$/;
// Sizes and effects of the Font Awesome stylesheet. They mean nothing without it.
const UTILITY_CLASS = /^fa-(fw|2xs|xs|sm|lg|xl|2xl|\d+x|spin|pulse|inverse|border)$/;

/** Splits a class such as "fa-brands fa-github text-success" into the icon file and the remaining classes. */
export function parseBrandIcon(className?: string) {
  const classes = className?.split(/\s+/).filter(Boolean) ?? [];
  const style = classes.find((name) => Object.hasOwn(STYLE_FOLDERS, name));
  const others = classes.filter((name) => !Object.hasOwn(STYLE_FOLDERS, name) && !UTILITY_CLASS.test(name));
  const icon = others.find((name) => ICON_NAME.test(name));

  if (!icon) {
    return null;
  }

  return {
    className: others.filter((name) => name !== icon).join(" "),
    url: `${ICON_BASE_URL}/${style ? STYLE_FOLDERS[style] : DEFAULT_FOLDER}/${icon.replace(ICON_NAME, "$1")}.svg`,
  };
}
