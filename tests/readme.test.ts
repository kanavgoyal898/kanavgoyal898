import assert from "node:assert/strict";
import { test } from "node:test";

import { drawActivity, drawLink, drawLogos, drawRole, getLogoColumns } from "../src/components.ts";
import { drawBlob, drawSkyline } from "../src/drawings.ts";
import { arrange, drawCell, LAYOUTS, type Tile } from "../src/layout.ts";
import { fetchMedia, isDark, type Media } from "../src/media.ts";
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
  experiences: [
    {
      organization: "Optum",
      roles: [{ current: true, location: "Bangalore", startMonth: 7, startYear: 2026, title: "Associate" }],
      URL: "https://optum.com",
    },
  ],
  pages: [
    { name: "Home", sections: [{ title: "On repeat", type: "profile" }] },
    {
      name: "Things I do",
      sections: [
        { title: "Jobs", type: "experiences" },
        { title: "Built", type: "projects" },
        { title: "Known", type: "skills" },
        { title: "Pulse", type: "contributions" },
      ],
    },
    {
      name: "About",
      sections: [
        { title: "Awards", type: "awards" },
        { title: "Certificates", type: "certificates" },
        { title: "Education", type: "academics" },
        { title: "From the future", type: "hologram" },
      ],
    },
    { name: "Shelf", sections: [{ type: "pictures" }, { title: "Books", type: "books" }, { title: "Gearbox", type: "gears" }] },
    { name: "Notes" },
  ],
  skills: [{ options: [{ imageURL: LOGO_URL, name: "C++" }, { name: "Maths" }], title: "Languages" }],
  socials: [{ name: "Github", URL: "https://github.com/me" }, { name: "LinkedIn", URL: "https://linkedin.com/in/me" }],
  song: { artist: "The 1975", title: "Somebody Else", URL: "https://open.spotify.com/track/1" },
  user: {
    city: "Bangalore",
    content: "First one. Another.<br><br>\nSecond.",
    country: "India",
    fullName: "Me",
    mails: [{ address: "me@x.dev" }],
    resumeUrl: "https://cdn.dev/resume.pdf",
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
// A phone shows the days in two halves, so there must be more than one week.
const twoWeeks = [...activity.contributions, ...activity.contributions, ...activity.contributions];
const render = (changes: Partial<Content> = {}) =>
  renderReadme({ activity: { ...activity, contributions: twoWeeks }, content: { ...content, ...changes }, media, siteUrl: "https://portfolio.dev", today: "2026-01-07" });
/** The README as GitHub shows it: without comments. */
const hideComments = (readme: string) => readme.replace(/<!--[\s\S]*?-->/g, "");

test("the biography becomes plain paragraphs", () => {
  assert.deepEqual(toParagraphs("One <i>two</i>.\n<br><br>\nA &amp; B"), ["One two.", "A & B"]);
});

test("a link drops an address that is not http", () => {
  assert.equal(link("x", "https://x.dev/?a=1&b=2"), '<a href="https://x.dev/?a=1&amp;b=2">x</a>');
  assert.equal(link("x", "javascript:alert(1)"), "x");
  assert.equal(link("x", undefined), "x");
});

test("the page has its tiles in order: panels, the role, links, the skyline and the other links", () => {
  const { readme } = render();
  let position = 0;

  for (const text of [
    'alt="Me, @me, Engineer, Bangalore, India. First one. Known: C++"',
    '<a href="https://optum.com">',
    'alt="Associate, Optum, Jul 2026 – Present, Bangalore"',
    '<a href="https://portfolio.dev">',
    'alt="portfolio.dev"',
    '<a href="https://linkedin.com/in/me">',
    'alt="LinkedIn"',
    '<a href="https://cdn.dev/resume.pdf">',
    "1,006 contributions",
    '<a href="mailto:me@x.dev">',
    'alt="me@x.dev"',
    '<a href="https://open.spotify.com/track/1">',
    'alt="On repeat Somebody Else by The 1975"',
  ]) {
    const found = readme.indexOf(text, position);
    assert.ok(found >= 0, `missing or out of order: ${text}`);
    position = found;
  }
  assert.ok(!readme.includes('alt="Github"'), "the reader is already on GitHub");
});

test("every other section stays on the site", () => {
  const readme = hideComments(render({ song: undefined }).readme);

  for (const text of ["Another", "Second", "Built", "Awards", "Education", "From the future", "Shelf", "Notes", "On repeat", "undefined"]) {
    assert.ok(!readme.includes(text), `should not include: ${text}`);
  }
});

test("without a current role the latest one is shown", () => {
  const roles = [{ endYear: 2025, startYear: 2024, title: "Intern" }, { endYear: 2023, startYear: 2022, title: "Tutor" }];
  const readme = hideComments(render({ experiences: [{ organization: "Lab", roles }] }).readme);

  assert.ok(readme.includes("Intern, Lab, 2024 – 2025") && !readme.includes("Tutor"));
});

test("labels from Site Settings replace the defaults", () => {
  const { readme } = render({ labels: { present: "Now" } });

  assert.ok(readme.includes("Jul 2026 – Now"));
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

test("in every layout a row reaches both edges, with equal gaps and heights, on the same four columns", () => {
  const toTile = (alt: string, size: Tile["size"], height = 50): Tile => ({
    alt,
    draw: (_, width, minHeight) => ({ body: `<tile width="${width}"/>`, height: Math.max(height, minHeight) }),
    kind: "x",
    size,
  });
  const rows = arrange([
    ...["a", "b", "c", "d", "e", "f", "g"].map((name, index) => toTile(name, "link", 50 + index)),
    toTile("wide", "full", 300),
    toTile("job", "banner", 130),
    toTile("tall", "panel", 400),
    toTile("low", "panel", 180),
  ]);

  assert.deepEqual(rows.map((row) => row.map((cell) => cell.tiles.map(({ alt }) => alt).join("+"))), [
    ["tall+low"],
    ["job"],
    ["a", "b", "c", "d"],
    ["wide"],
    ["e", "f", "g"],
  ]);
  for (const layout of LAYOUTS) {
    for (const row of rows.filter(({ length }) => length > 1)) {
      const cells = row.map((cell) => drawCell(cell, layout, "light"));
      let x = 0;
      const edges = cells.map(({ body, width }) => {
        const left = x + Number(body.match(/^<g transform="translate\(([\d.]+) 0\)"><g/)?.[1] ?? 0);
        x += width;
        return { left, right: left + Number(body.match(/<tile width="([\d.]+)"/)?.[1]) };
      });
      assert.equal(edges[0].left, 0);
      const column = (layout.width + layout.gap) / 4;
      assert.ok(edges.every(({ left }) => Math.abs(left / column - Math.round(left / column)) < 0.001));
      assert.ok(Math.abs(edges[edges.length - 1].right - layout.width) < 0.01);
      edges.slice(1).forEach(({ left }, index) => assert.ok(Math.abs(left - edges[index].right - layout.gap) < 0.01));
      assert.equal(new Set(cells.map(({ height }) => height)).size, 1);
    }
  }
});

test("panels are side by side in a wide layout and below each other on a phone", () => {
  const draw = (natural: number): Tile["draw"] => (_, __, minHeight) => ({ body: "", height: Math.max(natural, minHeight) });
  const [[panels]] = arrange([400, 100, 100].map((height) => ({ alt: "", draw: draw(height), kind: "x", size: "panel" })));
  const [phone, , wide] = LAYOUTS.map((layout) => drawCell(panels, layout, "light").height - layout.gap);

  assert.equal(phone, 600 + 2 * LAYOUTS[0].gap);
  assert.equal(wide, 400);
});

test("pictures are a percentage of the page, so they fill it in every window", () => {
  const sizes = [...render().readme.matchAll(/<img [^>]*width="([\d.]+)%"/g)].map(([, size]) => Number(size));

  assert.equal(sizes.length, render().readme.match(/<img /g)?.length);
  assert.equal(sizes.reduce((sum, size) => sum + size, 0) % 100 < 0.01, true);
});

test("a link has a shorter text and no arrow where the space is small", () => {
  const draw = drawLink({ shortText: "Email", text: "a.long.address@example.com" });
  const countLetters = (width: number) => draw("light", width, 0).body.match(/<use /g)?.length;

  assert.equal(countLetters(400), 26);
  assert.equal(countLetters(146), 5);
  assert.ok(draw("light", 400, 0).body.includes("<path"));
  assert.ok(!draw("light", 70, 0).body.includes("<path"));
});

test("logos fill their rows", () => {
  assert.equal(getLogoColumns(39, 372), 13);
  assert.equal(getLogoColumns(12, 240), 6);
  for (let count = 1; count <= 120; count++) {
    // As few rows as fit, so one more skill never adds more than one row.
    assert.equal(Math.ceil(count / getLogoColumns(count, 372)), Math.ceil(count / 13), `${count} logos`);
  }
});

test("only a dark logo is inverted, and only in the dark theme", () => {
  const logo = (color: string) =>
    toDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4" fill="${color}"/></svg>`);
  const icon = { data: logo("#000"), isDark: isDark(logo("#000")) };

  assert.equal(icon.isDark, true);
  assert.equal(isDark(logo("#61dafb")), false);
  const draw = drawLogos({ logos: [icon] });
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

test("a single line break in the biography keeps the words apart", () => {
  assert.deepEqual(toParagraphs("Hello there.<br>Second line"), ["Hello there. Second line"]);
  assert.deepEqual(toParagraphs("<ul><li>One</li><li>Two</li></ul>"), ["One Two"]);
});

test("incomplete entries in Sanity are left out", () => {
  const socials = [{ URL: "https://no-name.dev" }, { name: "No address" }, { name: "LinkedIn", URL: "https://linkedin.com/in/me" }] as Content["socials"];
  const user = { ...content.user!, mails: [{ type: "work" }, { address: "me@x.dev" }] } as Content["user"];
  const experiences = [{ organization: "Lab", roles: [{ current: true }] }] as Content["experiences"];
  const { readme } = render({ experiences, socials, user });

  assert.doesNotMatch(readme, /undefined|no-name|No address|Lab/);
  assert.ok(readme.includes('alt="LinkedIn"') && readme.includes("mailto:me@x.dev"));
});

test("a long job title gets a second line instead of leaving its tile", () => {
  const draw = (title: string) => drawRole({ isCurrent: true, meta: ["2026"], organization: "Lab", title })("light", 255, 0);

  assert.ok(draw("Senior Software Development Engineer").height > draw("Intern").height);
});

const LOGO_ANSWER = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>';
/** Answers every request for an icon, and requests for the logo as given. */
const answer = (logo: () => Response) => async (url: string | URL) => (String(url) === LOGO_URL ? logo() : new Response(LOGO_ANSWER));

test("an outage of an image host stops the build, so the last good page stays", async (t) => {
  t.mock.method(globalThis, "fetch", answer(() => new Response("", { status: 503 })));
  await assert.rejects(fetchMedia(content), /cpp\.svg.*503/);

  t.mock.method(globalThis, "fetch", answer(() => { throw new TypeError("fetch failed"); }));
  await assert.rejects(fetchMedia(content), /cpp\.svg.*fetch failed/);
});

test("a logo that is gone or not a known image type is left out", async (t) => {
  t.mock.method(console, "warn", () => {});
  const load = async (logo: () => Response) => {
    t.mock.method(globalThis, "fetch", answer(logo));
    return (await fetchMedia(content)).logos.size;
  };
  const withType = (type: string) => () => new Response(LOGO_ANSWER, { headers: { "content-type": type } });

  assert.equal(await load(withType("image/svg+xml; charset=utf-8")), 1);
  assert.equal(await load(() => new Response("", { status: 404 })), 0);
  assert.equal(await load(withType("text/html")), 0);
  assert.equal(await load(withType("image/webp")), 0, "resvg cannot read it, so its tone is unknown");
  assert.equal(await load(withType('image/svg+xml" x="1')), 0);
});

test("text the fonts cannot show stops the build with a message that names it", () => {
  assert.throws(() => render({ song: { title: "봄날", URL: "https://open.spotify.com/track/1" } }), /no letter .*봄날/);
});

test("on a phone a link in a row of three shows its whole name", () => {
  const width = (LAYOUTS[0].width - 2 * LAYOUTS[0].gap) / 3;
  assert.equal(drawLink({ icons: { dark: { data: "data:," }, light: { data: "data:," } }, shortText: "Instagram", text: "Instagram" })("light", width, 0).body.match(/<use /g)?.length, 9);
});

test("a page without a profile is not published", () => {
  assert.throws(() => render({ pages: [{ name: "Shelf", sections: [{ type: "books" }] }] }), /profile section/);
});

test("an experience without an organization and a song without a title are left out", () => {
  const experiences = [{ roles: [{ current: true, title: "Ghost" }] }] as unknown as Content["experiences"];
  const song = { artist: "Someone", URL: "https://open.spotify.com/track/1" } as Content["song"];

  assert.doesNotMatch(render({ experiences, song }).readme, /Ghost|Someone|undefined/);
});

test("without a current role the newest one is shown, whatever the order in Sanity", () => {
  const roles = [{ endYear: 2023, startYear: 2022, title: "Tutor" }, { endMonth: 5, endYear: 2025, startYear: 2023, title: "Engineer" }, { endMonth: 2, endYear: 2025, startYear: 2024, title: "Intern" }];

  assert.match(render({ experiences: [{ organization: "Lab", roles }] }).readme, /Engineer, Lab/);
});

test("typographic and numeric codes become characters", () => {
  assert.deepEqual(toParagraphs("It&rsquo;s me &mdash; &#8217;&#x27;&apos;"), ["It’s me — ’''"]);
});

test("a long section title stays inside its tile", () => {
  const eyebrow = "My whole year on GitHub in contributions";
  const countLetters = (width: number) => drawLogos({ eyebrow, logos: [{ data: "data:," }] })("light", width, 0).body.match(/<use /g)!.length;

  assert.ok(countLetters(255) < countLetters(844));
});

test("the skyline stays below the count at the right, however high its last buildings are", () => {
  for (const roof of [0, 40, 200]) {
    const skyline = () => ({ body: "<city/>", getFloor: () => 0, getRoof: () => roof, height: 260, width: 500 });
    const { body } = drawActivity({ caption: "c", skyline, total: "9", unit: "u" })("light", 844, 0);
    const [, top, scale] = body.match(/translate\([\d.]+ ([\d.]+)\) scale\(([\d.]+)\)"><city/)!.map(Number);
    const lowestLine = Math.max(...[...body.matchAll(/translate\((\d[\d.]*) ([\d.]+)\) scale/g)].filter(([, x]) => Number(x) > 600).map(([, , y]) => Number(y)));

    assert.ok(top + roof * scale >= lowestLine + 10, `roof at ${roof}`);
  }
});

test("on a phone the title of the activity only makes room for the number beside it", () => {
  const skyline = () => ({ body: "", getFloor: () => 0, getRoof: () => 0, height: 100, width: 300 });
  const countLetters = (eyebrow?: string) =>
    drawActivity({ caption: "c", eyebrow, skyline, total: "1,037", unit: "contributions in the last year" })("light", 310, 0).body.match(/<use /g)!.length;

  assert.equal(countLetters("Contributions") - countLetters(), "Contributions".length);
});

test("a phone shows every day of the year in two halves with the same scale", () => {
  const year = Array.from({ length: 53 * 7 }, (_, index) => ({ color: "", count: index === 360 ? 100 : 4, date: "2026-03-15", projects: [] }));
  const count = (svg: string) => svg.match(/<g class="b /g)?.length;
  const [first, second] = [drawSkyline(year, "light", 0), drawSkyline(year, "light", 1)];

  assert.equal(count(first.body)! + count(second.body)!, year.length);
  // The busiest day of the year sets the height of the buildings in both halves.
  const quietYear = year.map((day) => ({ ...day, count: 4 }));
  assert.ok(first.height < drawSkyline(quietYear, "light", 0).height);
  const draw = (width: number) =>
    drawActivity({ caption: "c", skyline: (theme, half) => drawSkyline(year, theme, half), total: "9", unit: "u" })("light", width, 0).body;
  assert.equal(count(draw(310)), year.length);
  assert.equal(count(draw(844)), year.length);
});

test("a comment at the end repeats the profile as text, with what the page leaves out", () => {
  const roles = [...content.experiences[0].roles!, { endYear: 2025, startYear: 2024, title: "Intern" }];
  const { readme } = render({ experiences: [{ ...content.experiences[0], roles }] });

  assert.ok(
    readme.endsWith(`</p>

<!--
# Me (@me)

Engineer, Bangalore, India

First one. Another.

Second.

## Experience

- Associate, Optum, Jul 2026 – Present, Bangalore
- Intern, Optum, 2024 – 2025

## Skills

- Languages: C++, Maths

## GitHub activity

1,006 contributions in the last year

## Links

- Portfolio: https://portfolio.dev
- Github: https://github.com/me
- LinkedIn: https://linkedin.com/in/me
- Resume: https://cdn.dev/resume.pdf
- Email: me@x.dev
- On repeat Somebody Else by The 1975: https://open.spotify.com/track/1
-->
`),
    readme.slice(readme.lastIndexOf("<!--")),
  );
});

test("text from Sanity cannot end the comment and show up on the page", () => {
  const visible = hideComments(render().readme);

  for (const end of ["-->", "--!>", "--&gt;"]) {
    const { readme } = render({ user: { ...content.user!, content: `First one. A ${end} B` } });
    assert.equal(hideComments(readme), visible, end);
    assert.equal(readme.match(/--!?>/g)?.length, 2, end);
  }
});

test("the text leaves out a section that is not on the site", () => {
  const { readme } = render({ pages: [{ name: "Home", sections: [{ type: "profile" }] }] });

  assert.doesNotMatch(readme, /## (Experience|Skills|GitHub activity)|undefined/);
  assert.match(readme, /## Links/);
});

test("a role shows an arrow only when it links to its organization", () => {
  const roles = content.experiences[0].roles;
  const draw = (hasLink: boolean) => drawRole({ hasLink, meta: ["2026"], organization: "Lab", title: "Intern" })("light", 844, 0).body;

  assert.ok(draw(true).includes("<path") && !draw(false).includes("<path"));
  assert.doesNotMatch(hideComments(render({ experiences: [{ organization: "Lab", roles }] }).readme), /<a [^>]*><picture>(?:(?!<\/picture>).)*alt="Associate, Lab/);
});

test("logos in a tall tile are spread evenly instead of in rows far apart", () => {
  const logos = Array.from({ length: 39 }, () => ({ data: "data:," }));
  const countPlaces = (minHeight: number) => {
    const { body } = drawLogos({ eyebrow: "Skills", logos })("light", 416, minHeight);
    const places = [...body.matchAll(/<image [^>]*x="([\d.]+)" y="([\d.]+)"/g)].map(([, x, y]) => [Number(x), Number(y)]);
    const [xs, ys] = [0, 1].map((axis) => [...new Set(places.map((place) => place[axis]))].toSorted((a, b) => a - b));
    return { columns: xs.length, stepX: xs[1] - xs[0], stepY: ys[1] - ys[0] };
  };

  assert.equal(countPlaces(0).columns, 13);
  const { stepX, stepY } = countPlaces(294);
  assert.ok(stepY / stepX < 1.25 && stepX / stepY < 1.25, `${stepX} by ${stepY}`);
});

test("a role with an address that cannot be a link looks like one without an address", () => {
  const { organization, roles } = content.experiences[0];
  const withUrl = (URL?: string) => hideComments(render({ experiences: [{ organization, roles, URL }] }).readme);

  assert.equal(withUrl("optum.com"), withUrl(undefined));
  assert.notEqual(withUrl("https://optum.com"), withUrl(undefined));
});
