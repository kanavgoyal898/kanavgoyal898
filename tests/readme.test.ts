import assert from "node:assert/strict";
import { test } from "node:test";

import { drawActivity, drawLink } from "../src/components.ts";
import { drawBlob } from "../src/drawings.ts";
import { drawCell, LAYOUTS, type Tile, toRow } from "../src/layout.ts";
import { fetchIcons, type Icons } from "../src/media.ts";
import { getWeeks, link, renderReadme } from "../src/readme.ts";
import { measure, wrapText } from "../src/text.ts";
import type { Activity, Content } from "../src/types.ts";

const icon = { dark: "data:image/svg+xml;base64,DARK", light: "data:image/svg+xml;base64,LIGHT" };
const icons: Icons = new Map([["fa-brands fa-linkedin", icon]]);
const content: Content = {
  socials: [
    { name: "Github", URL: "https://github.com/me/" },
    { className: "fa-brands fa-linkedin", name: "LinkedIn", URL: "https://linkedin.com/in/me" },
    { name: "Empty" },
  ],
  user: {
    city: "Bangalore",
    country: "India",
    fullName: "Me & Co",
    mails: [{ address: "me@x.dev" }],
    resumeUrl: "https://cdn.dev/cv.pdf",
    title: "Engineer",
    username: "me",
  },
};
const activity: Activity = { contributions: Array.from({ length: 16 }, () => ({ count: 1 })), totalContributions: 1006 };
const render = (changes: Partial<Content> = {}) => renderReadme({ activity, content: { ...content, ...changes }, icons, today: "2026-01-07" });

test("a link drops an address that is not http", () => {
  assert.equal(link("x", "https://x.dev/?a=1&b=2"), '<a href="https://x.dev/?a=1&amp;b=2">x</a>');
  assert.equal(link("x", "javascript:alert(1)"), "x");
  assert.equal(link("x", undefined), "x");
});

test("the page has the profile, one row of links and the activity", () => {
  const { readme } = render();
  const parts = [...readme.matchAll(/(?:<a href="([^"]+)">)?<picture>.*?width="([^"]+)" alt="([^"]+)"/g)].map(([, url, size, alt]) => [alt, size, url]);

  assert.deepEqual(parts, [
    ["Me &amp; Co, @me · Engineer · Bangalore, India", "100%", undefined],
    ["Resume", `${100 / 3}%`, "https://cdn.dev/cv.pdf"],
    ["LinkedIn", `${100 / 3}%`, "https://linkedin.com/in/me"],
    ["Email", `${100 / 3}%`, "mailto:me@x.dev"],
    ["1,006 contributions in the last year, one bar per week", "100%", undefined],
  ]);
  assert.ok(!readme.includes("undefined"));
});

test("a label from Site Settings replaces the default", () => {
  assert.ok(render({ labels: { resume: "CV" } }).readme.includes('alt="CV"'));
});

test("the page and the drawings match, and no drawing loads anything from outside", () => {
  const { drawings, readme } = render();
  const used = new Set([...readme.matchAll(/assets\/([^"]+)/g)].map(([, file]) => file));

  assert.deepEqual([...drawings.keys()].toSorted(), [...used].toSorted());
  for (const [file, svg] of drawings) {
    const defined = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id));
    assert.ok([...svg.matchAll(/href="#([^"]+)"/g)].every(([, id]) => defined.has(id)), `${file} uses a letter it does not define`);
    assert.doesNotMatch(svg, /href="(?!data:|#)|url\((?!#)|NaN|undefined/, file);
  }
});

test("in every layout a row reaches both edges, with equal tiles and gaps", () => {
  const tile: Tile = { alt: "", draw: (_, width) => ({ body: `<tile width="${width}"/>`, height: 50 }), kind: "x" };

  for (const layout of LAYOUTS) {
    const edges = toRow([tile, tile, tile, tile, tile]).map((cell, index) => {
      const { body, width } = drawCell(cell, layout, "light");
      const left = index * width + Number(body.match(/translate\(([\d.]+) 0\)/)?.[1] ?? 0);
      return { left, right: left + Number(body.match(/<tile width="([\d.]+)"/)?.[1]) };
    });
    assert.equal(edges[0].left, 0);
    assert.ok(Math.abs(edges[4].right - layout.width) < 0.01);
    edges.slice(1).forEach(({ left }, index) => assert.ok(Math.abs(left - edges[index].right - layout.gap) < 0.01));
  }
});

test("a link shows only its icon where the name does not fit, and always its name without an icon", () => {
  const countLetters = (width: number, icons?: typeof icon) => drawLink({ icons, text: "Instagram" })("light", width).body.match(/<use /g)?.length ?? 0;

  assert.equal(countLetters(159, icon), 9);
  assert.equal(countLetters(55, icon), 0);
  assert.ok(countLetters(55) > 0);
});

test("days become weeks, and the last week may be short", () => {
  assert.deepEqual(getWeeks(activity.contributions), [7, 7, 2]);
});

test("the bars are centered on one line and leave the same space on both sides", () => {
  const { body } = drawActivity({ total: "9", unit: "x", weeks: [0, 4, 9] })("light", 844);
  const bars = [...body.matchAll(/class="bar" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map((match) => match.slice(1).map(Number));
  const middles = bars.map(([, y, , height]) => y + height / 2);

  assert.equal(bars.length, 3);
  assert.ok(Math.max(...middles) - Math.min(...middles) < 0.11);
  assert.ok(Math.abs(bars[0][0] - (844 - bars[2][0] - bars[2][2])) < 0.05);
  assert.ok(bars[0][3] < bars[1][3] && bars[1][3] < bars[2][3]);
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

test("an icon that cannot be loaded stops the build, so the last good page stays", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("", { status: 503 }));

  await assert.rejects(fetchIcons(content), /icon "fa-.*503/);
});

test("icons are painted in the text color of each theme", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response('<svg viewBox="0 0 1 1"/>'));
  const { dark, light } = (await fetchIcons(content)).get("fa-brands fa-linkedin")!;

  assert.notEqual(dark, light);
  assert.match(Buffer.from(light.split(",")[1], "base64").toString(), /^<svg fill="#/);
});
