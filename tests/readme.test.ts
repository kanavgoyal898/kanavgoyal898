import assert from "node:assert/strict";
import { test } from "node:test";

import { drawChips, toBalancedRows } from "../src/components.ts";
import { drawBlob, drawSkyline } from "../src/drawings.ts";
import { arrange, drawCell, type Layout, type Tile, WIDTHS } from "../src/layout.ts";
import { isDark, type Media } from "../src/media.ts";
import { link, renderReadme, toParagraphs } from "../src/readme.ts";
import { measure, wrapText } from "../src/text.ts";
import type { Activity, Content } from "../src/types.ts";

const LOGO_URL = "https://icons.dev/cpp.svg";
const toDataUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
const media: Media = {
  brandIcons: new Map(),
  logos: new Map([[LOGO_URL, { data: "data:image/png;base64,LOGO" }]]),
};
const content: Content = {
  academics: [{ id: "a", label: "2022 – 2026", score: "8.7", subtitle: "NIT", title: "Bachelors" }],
  awards: [{ href: "https://a.dev", id: "b", label: "2025", subtitle: "Finalist", title: "Summer School" }],
  certificates: [],
  experiences: [
    {
      organization: "Optum",
      roles: [{ current: true, description: ["Built <b>pipelines</b>"], location: "Bangalore", startMonth: 7, startYear: 2026, title: "Associate" }],
      URL: "https://optum.com",
    },
  ],
  pages: [
    { name: "Home", sections: [{ title: "On repeat", type: "profile" }] },
    {
      name: "Things I do",
      sections: [
        { title: "Jobs", type: "experiences" },
        { linkLabel: "Browse all", title: "Built", type: "projects" },
        { linkLabel: "See more", linkURL: "https://more.dev", title: "Known", type: "skills" },
        { title: "Pulse", type: "contributions" },
      ],
    },
    {
      name: "About",
      sections: [
        { title: "Awards", type: "awards" },
        { title: "Certificates", type: "certificates" },
        { title: "Education", type: "academics" },
        { items: [{ description: "A <i>talk</i>", href: "https://t.dev", id: "f", title: "PyCon" }], title: "Talks", type: "custom" },
        { title: "From the future", type: "hologram" },
      ],
    },
    { name: "Shelf", sections: [{ type: "pictures" }, { title: "Books", type: "books" }, { title: "Gearbox", type: "gears" }] },
    { name: "Notes" },
  ],
  skills: [{ options: [{ imageURL: LOGO_URL, name: "C++", URL: "https://cppreference.com" }, { name: "Maths" }], title: "Languages" }],
  socials: [{ name: "Github", URL: "https://github.com/me" }, { name: "LinkedIn", URL: "https://linkedin.com/in/me" }],
  song: { artist: "The 1975", title: "Somebody Else", URL: "https://open.spotify.com/track/1" },
  testScores: [],
  user: {
    city: "Bangalore",
    content: "First.<br><br>\nSecond.",
    country: "India",
    fullName: "Me",
    mails: [{ address: "me@x.dev" }],
    title: "Engineer",
    username: "me",
  },
};
const activity: Activity = {
  contributions: [
    { color: "", count: 0, date: "2026-01-04", isPadding: true, projects: [] },
    { color: "", count: 4, date: "2026-01-05", projects: [{ count: 4, name: "me/dss" }] },
    { color: "", count: 2, date: "2026-01-06", projects: [] },
    { color: "", count: 0, date: "2026-01-07", projects: [] },
  ],
  hasProjects: true,
  totalContributions: 1006,
};
const render = (changes: Partial<Content> = {}) =>
  renderReadme({ activity, content: { ...content, ...changes }, media, today: "2026-01-07" });

test("the biography becomes plain paragraphs", () => {
  assert.deepEqual(toParagraphs("One <i>two</i>.\n<br><br>\nA &amp; B"), ["One two.", "A & B"]);
});

test("a link drops an address that is not http", () => {
  assert.equal(link("x", "https://x.dev/?a=1&b=2"), '<a href="https://x.dev/?a=1&amp;b=2">x</a>');
  assert.equal(link("x", "javascript:alert(1)"), "x");
  assert.equal(link("x", undefined), "x");
});

test("the page shows every section of every page in the order from Sanity", () => {
  const { readme } = render();
  let position = 0;

  for (const text of [
    'alt="Me, @me, Engineer, Bangalore, India"',
    'alt="First. Second."',
    '<a href="https://linkedin.com/in/me">',
    'alt="LinkedIn"',
    '<a href="mailto:me@x.dev">',
    'alt="me@x.dev"',
    'alt="On repeat Somebody Else by The 1975"',
    '<a href="https://optum.com">',
    'alt="Associate, Optum, Jul 2026 – Present, Bangalore. Built pipelines"',
    "Languages: C++, Maths",
    "1,006 contributions",
    "Bachelors, NIT, Score: 8.7, 2022 – 2026",
    'alt="Summer School, Finalist, 2025"',
    '<a href="https://t.dev">',
    'alt="PyCon, A talk"',
  ]) {
    const found = readme.indexOf(text, position);
    assert.ok(found >= 0, `missing or out of order: ${text}`);
    position = found;
  }
  assert.ok(!readme.includes("undefined"));
  assert.ok(!readme.includes("dss"), "repositories are not listed");
  assert.ok(!readme.includes('alt="Github"'), "the reader is already on GitHub");
});

test("a section that is empty, unknown or only for the site, and a page without content leave nothing behind", () => {
  const { readme } = render({ song: undefined });

  for (const text of ["Certificates", "From the future", "Notes", 'alt="Built"', "Browse all", "Shelf", "Books", "Gearbox", "On repeat", "undefined"]) {
    assert.ok(!readme.includes(text), `should not include: ${text}`);
  }
});

test("labels from Site Settings replace the defaults", () => {
  const { readme } = render({ labels: { present: "Now", score: "GPA" } });

  assert.ok(readme.includes("Jul 2026 – Now") && readme.includes("GPA: 8.7"));
});

test("the page and the drawings match, and no drawing loads anything from outside", () => {
  const { drawings, readme } = render();
  const used = new Set([...readme.matchAll(/assets\/([^" ]+)/g)].map(([, file]) => file));

  assert.deepEqual([...drawings.keys()].toSorted(), [...used].toSorted());
  for (const [file, svg] of drawings) {
    const defined = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id));
    assert.ok([...svg.matchAll(/href="#([^"]+)"/g)].every(([, id]) => defined.has(id)), `${file} uses a letter it does not define`);
    assert.doesNotMatch(svg, /href="(?!data:|#)|url\((?!#)|NaN|undefined/, file);
  }
  const svgs = [...drawings.values()].join("");
  assert.ok(svgs.includes("base64,LOGO"));
});

test("every row reaches both edges, and its gaps are gaps of the four columns", () => {
  const toTile = (alt: string, size: Tile["size"], height: number): Tile => ({
    alt,
    draw: (_, __, minHeight) => ({ body: "", height: Math.max(height, minHeight) }),
    kind: "x",
    size,
  });
  const toTiles = (name: string, size: Tile["size"], heights: number[]) => heights.map((height, index) => toTile(`${name}${index}`, size, height));
  const rows = arrange([
    toTiles("link", "link", [50, 50, 50, 50, 50, 50]),
    toTiles("panel", "panel", [400, 180, 190, 200]),
    toTiles("award", "card", [100]),
    toTiles("certificate", "card", [100, 140, 120, 90]),
    toTiles("wide", "full", [300]),
    toTiles("score", "card", [80, 80]),
  ]);

  assert.deepEqual(rows.map((row) => row.map((cell) => cell.tiles.map(({ alt }) => alt).join("+"))), [
    ["link0", "link1", "link2", "link3"],
    ["link4", "link5"],
    ["panel0", "panel1+panel2"],
    ["panel3"],
    ["certificate0", "certificate1", "certificate2", "certificate3"],
    ["wide0"],
    ["award0", "score0", "score1"],
  ]);
  for (const row of rows) {
    let x = 0;
    for (const cell of row) {
      assert.equal(x % ((WIDTHS.wide + 12) / 4), 0);
      x += drawCell(cell, "wide", "light").width;
    }
    assert.equal(x, WIDTHS.wide);
    assert.equal(new Set(row.map(({ wide }) => wide.height)).size, 1);
    const phone = row.reduce((sum, cell) => sum + drawCell(cell, "phone" satisfies Layout, "light").width, 0);
    assert.equal(phone % WIDTHS.phone, 0);
  }
});

test("chips are spread over as few rows as possible, without a nearly empty last one", () => {
  assert.deepEqual(toBalancedRows([40, 40, 40, 40], 135, 5), [[0, 1], [2, 3]]);
  assert.deepEqual(toBalancedRows([40, 40, 40], 135, 5), [[0, 1, 2]]);
});

test("a tile with a link never shares its picture", () => {
  const draw: Tile["draw"] = (_, __, minHeight) => ({ body: "", height: Math.max(100, minHeight) });
  const tiles: Tile[] = ["", "", "https://x.dev", ""].map((url, index) => ({
    alt: String(index),
    draw: index ? draw : (_, __, minHeight) => ({ body: "", height: Math.max(900, minHeight) }),
    kind: "x",
    size: "panel",
    url: url || undefined,
  }));

  for (const cell of arrange([tiles]).flat()) {
    assert.ok(cell.tiles.length === 1 || cell.tiles.every(({ url }) => !url));
  }
});

test("only a dark logo is inverted, and only in the dark theme", () => {
  const logo = (color: string) =>
    toDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4" fill="${color}"/></svg>`);
  const icon = { data: logo("#000"), isDark: isDark(logo("#000")) };

  assert.equal(icon.isDark, true);
  assert.equal(isDark(logo("#61dafb")), false);
  const draw = drawChips({ chips: [{ icon, text: "Next.js" }], eyebrow: "Tools" });
  assert.ok(draw("dark", 420, 0).body.includes("invert"));
  assert.ok(!draw("light", 420, 0).body.includes("invert"));
});

test("the skyline draws real days only and marks a private day as hollow", () => {
  const { body: svg } = drawSkyline(activity.contributions, "light");

  assert.equal(svg.match(/<g class="b /g)?.length, 2);
  assert.equal(svg.match(/class="ground"/g)?.length, 1);
  assert.match(svg, /class="b private"/);
});

test("the blob keeps its look for a day and its stylesheet is valid XML", () => {
  const svg = drawBlob("me", "2026-01-05");
  const css = svg.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? "";

  assert.equal(svg, drawBlob("me", "2026-01-05"));
  assert.notEqual(svg, drawBlob("me", "2026-01-06"));
  assert.ok(css.includes("@keyframes mo-blink"));
  assert.doesNotMatch(css, /<|&(?!(amp|lt|gt|quot);)/);
  assert.match(svg, /^<svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
});

test("a word that is too long for its tile is cut", () => {
  const style = { fill: "#000", font: "label", size: 12.5 } as const;
  const [line, ...rest] = wrapText("neetcode-submissions", 80, style, 1);

  assert.equal(rest.length, 0);
  assert.match(line, /^neetcode.*…$/);
  assert.ok(measure(line, style) <= 80);
  assert.deepEqual(wrapText("arX", 80, style, 1), ["arX"]);
});
