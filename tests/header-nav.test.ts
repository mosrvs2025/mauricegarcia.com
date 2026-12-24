import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), "utf8");

/** The text of the `@media <query> { … }` block that starts at `query`, with nested braces balanced. */
function mediaBlock(css: string, query: string): string {
  const start = css.indexOf(`@media ${query} {`);
  assert.ok(start >= 0, `missing @media ${query}`);
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}" && --depth === 0) return css.slice(start, i + 1);
  }
  throw new Error("unbalanced");
}

test("header: every nav item is still there, with the mobile menu, and Work with me goes straight to the form", () => {
  const h = read("components/Header.tsx");
  for (const label of ["Projects", "Products", "Learn", "Updates", "Build log", "Writing", "About", "Work with me"]) assert.ok(h.includes(`label: "${label}"`), label);
  assert.match(h, /<Link href="\/connect" className="nav-cta[^>]*>.*Work with me/, "the header call to action opens the contact form");
  assert.match(h, /\{ href: "\/connect", label: "Work with me" \}/, "so does the mobile menu");
  assert.match(read("components/Footer.tsx"), /href="\/services"/, "the longer page stays reachable");
  assert.match(h, /className="menu-toggle/);
  assert.match(h, /id="mobile-menu"/);
});

test("header: from 1100px up no nav link or Work with me label wraps, in every identity including the SOFTWORKS rail", () => {
  const css = read("app/identities.css");
  const block = mediaBlock(css, "(min-width:1100px)");
  assert.match(block, /\.desktop-nav a, \.nav-cta \{ white-space:nowrap; \}/);
  assert.doesNotMatch(css, /\.nav-cta\) \{ white-space:normal/, "the rail exception that let labels wrap is gone");
  // gaps and type scale with the viewport instead of using fixed values that overflow at 1100–1440
  assert.match(block, /\.nav-bar \{ gap:clamp\(/);
  assert.match(block, /\.desktop-nav \{ gap:clamp\(/);
  // below 1100 the previous tablet and menu rules are untouched
  assert.match(css, /@media \(min-width:761px\) and \(max-width:920px\)/);
  assert.match(read("app/globals.css"), /@media\(max-width:760px\) \{[^\n]*\.desktop-nav \{ display:none; \}/);
});

test("header: the identity pill uses its short label at every width, and keeps the current identity in its accessible name", () => {
  const skins = read("app/skins.css");
  assert.match(skins, /^\.j-skin-label \{ display:none; \} \.j-skin-short \{ display:inline; \}/m);
  assert.doesNotMatch(skins, /@media \(max-width:1180px\) \{ \.j-skin-label/);
  assert.match(read("components/SkinPicker.tsx"), /<span className="j-skin-short">Identity<span className="cx-status">: \{current\.name\}<\/span><\/span>/);
});
