import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import BuildLogPage from "../app/build-log/page";
import { BuildLogRow } from "../components/BuildLogEntry";
import { loadBuildLog, projectsOf, entrySchema } from "../lib/build-log";
import { Footer } from "../components/Footer";
import { site } from "../lib/site";

const entries = loadBuildLog();
const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), "utf8");
const page = async (project?: string | string[]) => renderToStaticMarkup(await BuildLogPage({ searchParams: Promise.resolve({ project }) }));
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

test("/build-log?project=<unknown> shows the empty notice and no entries, and does not mark All projects as current", async () => {
  for (const q of ["no-such-project", "Nope!!", ["no-such-project", "ultron"]]) {
    const html = await page(q);
    assert.match(html, /No entries for that project/, String(q));
    assert.equal(count(html, /class="bl-entry"/g), 0, `${String(q)}: no entries may render`);
    assert.doesNotMatch(html, /class="bl-ledger"/, "no empty <ol>");
    assert.doesNotMatch(html, /aria-current="page"/, "no filter is current for an unknown project");
  }
});

test("/build-log lists everything, and ?project=<known> lists only that project with its filter marked current", async () => {
  const all = await page();
  assert.equal(count(all, /class="bl-entry"/g), entries.length);
  assert.match(all, /aria-current="page"[^>]*>All projects/);
  assert.doesNotMatch(all, /No entries for that project/);
  for (const p of projectsOf(entries)) {
    const html = await page(p.slug);
    assert.equal(count(html, /class="bl-entry"/g), p.count, p.slug);
    assert.doesNotMatch(html, /aria-current="page"[^>]*>All projects/, p.slug);
    assert.match(html, new RegExp(`aria-current="page"[^>]*>${p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} `), p.slug);
  }
});

const row = (over = {}) => renderToStaticMarkup(BuildLogRow({ entry: entrySchema.parse({ id: "demo", date: "2026-12-01", project: "Demo", title: "A title", summary: "S", status: "shipped", tags: [], links: [{ label: "Try it", url: "https://example.com/x", kind: "live" }, { label: "Src", url: "https://example.com/y", kind: "repo" }], ...over }), number: 1 }));

test("an entry's date is named by text, not an aria-label on <time>, and the arrow glyph is hidden from screen readers", () => {
  const html = row();
  const time = /<time [^>]*>/.exec(html)![0];
  assert.doesNotMatch(time, /aria-label/);
  assert.match(html, /<time dateTime="2026-12-01"><span class="cx-status">December 1, 2026<\/span><span class="bl-day" aria-hidden="true">1<\/span><span class="bl-month" aria-hidden="true">Dec 2026<\/span><\/time>/);
  assert.equal(count(html, /↗/g), 2);
  assert.equal(count(html, /<span aria-hidden="true">↗<\/span>/g), 2, "every arrow is aria-hidden");
});

test("tab order matches reading order: body links come before the permalink and copy controls", () => {
  const html = row();
  const at = (s: string) => { const i = html.indexOf(s); assert.ok(i >= 0, s); return i; };
  assert.ok(at('class="bl-date"') < at('class="bl-body"'));
  assert.ok(at('class="bl-body"') < at('class="bl-side"'));
  assert.ok(at('https://example.com/y') < at('class="bl-perma"'), "last body link precedes the permalink controls");
  assert.ok(at('class="bl-perma"') < at('class="bl-copy"'));
  assert.doesNotMatch(/<div class="bl-side">.*?<\/div>/.exec(html)![0], /<a |<button/, "the side cell holds only the status stamp");
  // the CSS places .bl-perma after the body on narrow screens, not above it
  const css = read("app/journal.css");
  const narrow = css.slice(css.indexOf("@media (max-width:860px)"));
  assert.match(narrow, /\.bl-body \{[^}]*grid-row:2/);
  assert.match(narrow, /\.bl-perma \{[^}]*grid-row:3/);
  assert.doesNotMatch(narrow.slice(0, narrow.indexOf("@media (max-width:480px)")), /\.bl-perma[^{]*\{[^}]*grid-row:1/);
});

test("the copy button is server-rendered (no layout shift), hidden until hydrated, and announces from a live region outside the button", () => {
  const html = row();
  const btn = /<button[^>]*class="bl-copy"[^>]*>(.*?)<\/button>/.exec(html);
  assert.ok(btn, "button is in the server HTML");
  assert.match(btn![0], /data-ready="false"/);
  assert.doesNotMatch(btn![1], /aria-live|role=/, "no live region inside the button");
  assert.match(html, /<\/button><span class="cx-status" role="status" aria-live="polite"><\/span>/, "live region is a sibling, empty while idle");
  assert.match(read("app/journal.css"), /\.bl-copy\[data-ready="false"\] \{ visibility:hidden; \}/);
  const src = read("components/BuildLogCopy.tsx");
  assert.match(src, /copyText\(/, "uses the shared clipboard fallback");
  assert.match(src, /Couldn't copy/, "a failed copy is reported");
  assert.doesNotMatch(src, /location\.hash/, "no silent hash jump on failure");
  assert.match(read("components/ContactActions.tsx"), /from "@\/lib\/copy-text"/);
});

test("links that are not https are never rendered as anchors", () => {
  const e = entrySchema.parse({ id: "demo", date: "2026-12-01", project: "Demo", title: "T", summary: "S", status: "shipped", tags: [], links: [] });
  const html = renderToStaticMarkup(BuildLogRow({ entry: { ...e, links: [{ label: "Bad", url: "javascript:alert(1)", kind: "live" }, { label: "Good", url: "https://example.com/ok", kind: "live" }] }, number: 1 }));
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /https:\/\/example\.com\/ok/);
});

/** WCAG contrast ratio of two #rrggbb colours. */
const lum = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test("Neo-Pop: Build Log text never takes the pink accent on the yellow ground (2.34:1)", () => {
  const skins = read("app/skins.css");
  const pop = /html\[data-skin="pop"\] \{([^}]*)\}/.exec(skins)![1];
  const v = (name: string) => new RegExp(`--${name}:(#[0-9a-f]{6})`, "i").exec(pop)![1];
  assert.ok(ratio(v("j-accent"), v("j-bg")) < 3, "the accent really is too faint for text on this skin");
  assert.ok(ratio(v("j-text"), v("j-bg")) >= 4.5);
  const rule = /(html\[data-skin="pop"\] \.bl-day[^{]*)\{\s*color:var\(--j-text\);\s*\}/.exec(skins);
  assert.ok(rule, "pop overrides the day numeral colour");
  for (const sel of [".bl-day", ".bl-strip-title:hover", ".bl-filter a:hover", ".bl-link:hover .bl-label", ".bl-perma a:hover", ".bl-copy:hover"]) assert.ok(rule![1].includes(`html[data-skin="pop"] ${sel}`), sel);
});


test("the build log credits Grok Bot with an honest, labelled referral link", async () => {
  const html = await page();
  assert.match(html, /class="bl-built"/);
  assert.match(html, /Built with Grok Bot/);
  assert.match(html, /Try Grok Bot — first 2 weeks free \(referral link\)/);
  const open = html.indexOf('class="bl-built"');
  const close = html.indexOf("</p>", open);
  const credit = html.slice(open, close);
  assert.ok(credit.includes(`href="${site.grokBotReferralUrl}"`), "uses the site referral URL");
  assert.ok(credit.includes('rel="sponsored noopener"'), "labelled as a sponsored referral");
  assert.ok(credit.includes('target="_blank"'));
  assert.doesNotMatch(html, /usage reset|free usage|you get|your reward|credit after/i);
});

test("the footer carries a muted Grok Bot referral with the same offer and attributes", () => {
  const html = renderToStaticMarkup(Footer());
  assert.match(html, /class="j-muted j-footer-built"/);
  assert.match(html, /Built with /);
  assert.match(html, /first 2 weeks free \(referral link\)/);
  assert.ok(html.includes(`<a href="${site.grokBotReferralUrl}" rel="sponsored noopener" target="_blank">Grok Bot</a>`));
  assert.equal(site.grokBotReferralUrl, "https://grok.com/refer/bot?code=HSKSRKHDDH5D");
  assert.doesNotMatch(html, /usage reset|free usage|you get|your reward/i);
});

test("Neo-Pop referral hover uses ink, not the faint pink accent", () => {
  const skins = read("app/skins.css");
  assert.match(skins, /html\[data-skin="pop"\] \.bl-built a:hover, html\[data-skin="pop"\] \.j-footer-built a:hover \{ color:var\(--j-text\);/);
});
