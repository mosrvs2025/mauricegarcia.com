/**
 * Whole-site identities ("skins"). One component tree, restyled by CSS variables keyed on <html data-skin="...">.
 *
 *  - Living Galaxy (id "living-galaxy") is the flagship and the default look first-time visitors see: smoked glass over a
 *    slow nebula (components/GalaxyBackdrop.tsx), in the palette of the Ultimate+ app. It leads the switcher.
 *  - Three identities follow it in the switcher: SOFTWORKS (id "open-case"), MERCURY ("rogue-instrument")
 *    and PARALLAX ("unauthorized-manual"). The ids are older than the names and are kept so shared ?skin= links and
 *    saved choices keep working. Each is its own composition (navigation geometry, hero, project arrangement, material
 *    and motion), not just a palette. See docs/redesign/spec.md.
 *  - The seven older skins stay available under "More skins", led by Workshop (dark and warm, with the tappable square
 *    field), which was the default before Living Galaxy and is still what the legacy pages show.
 *
 * The attribute is always present: the server renders data-skin from DEFAULT_SKIN and SKIN_BOOT_SCRIPT corrects it in
 * <head> before first paint, so a remembered or shared (?skin=) choice never flashes the wrong look.
 */
export type SkinGroup = "flagship" | "identity" | "classic";
/** html[data-kind]: which hero composition a skin uses. The flagship shares the two-column hero of the classic skins. */
export type SkinKind = "identity" | "classic";
export type SiteSkin = {
  id: string; name: string; note: string; group: SkinGroup;
  /** [background, text, accent]. Used for the switcher previews and for the document's theme-color. */
  swatch: readonly [string, string, string];
  /** Specimen set in the identity's own display face inside the switcher (its fonts load only when the menu opens). */
  specimen: string;
  /** Font variables (from next/font in app/layout.tsx) this identity needs; warmed before a switch so text never reflows mid-fade. */
  fonts: readonly string[];
  /** Browser UI colour (<meta name="theme-color">). */
  themeColor: string;
};

export const SITE_SKINS = [
  { id: "living-galaxy", name: "Living Galaxy", note: "Smoked glass over a slow, living nebula. The default look.", group: "flagship", swatch: ["#070812", "#3ee6c4", "#8b6bff"], specimen: "Step inside.", fonts: ["--font-bricolage", "--font-instrument"], themeColor: "#070812" },
  { id: "open-case", name: "Softworks", note: "Architectural neumorphism. Matte ceramic, pressed controls.", group: "identity", swatch: ["#E8EEF2", "#1B2B3A", "#155E8A"], specimen: "Softworks", fonts: ["--font-manrope", "--font-dm-sans"], themeColor: "#E8EEF2" },
  { id: "rogue-instrument", name: "Rogue Instrument", note: "A hardware control panel for software that misbehaves.", group: "identity", swatch: ["#0D1214", "#E7EAE4", "#D6F24D"], specimen: "SYSTEMS DO MORE.", fonts: ["--font-saira", "--font-plex"], themeColor: "#0D1214" },
  { id: "unauthorized-manual", name: "Unauthorized Manual", note: "Try it. Break it. Understand it.", group: "identity", swatch: ["#F6EDE2", "#11100F", "#174CDB"], specimen: "DO NOT BUILD NORMAL", fonts: ["--font-archivo-black", "--font-public-sans"], themeColor: "#F6EDE2" },
  { id: "workshop", name: "Workshop (classic)", note: "Dark and warm, with a tappable square field. The original look.", group: "classic", swatch: ["#12100d", "#f3ede3", "#ff7a4d"], specimen: "Useful products.", fonts: ["--font-fraunces", "--font-instrument"], themeColor: "#12100d" },
  { id: "paper", name: "Paper & Ink", note: "A printed journal.", group: "classic", swatch: ["#f3eee3", "#1b1814", "#c8321f"], specimen: "Useful products.", fonts: ["--font-fraunces", "--font-instrument"], themeColor: "#f3eee3" },
  { id: "terminal", name: "Terminal", note: "Monospace, phosphor green.", group: "classic", swatch: ["#050805", "#c9f7d4", "#5cff8a"], specimen: "$ useful --products", fonts: [], themeColor: "#050805" },
  { id: "pop", name: "Neo-Pop", note: "Loud colour, hard shadows.", group: "classic", swatch: ["#ffe14d", "#111111", "#ff4fa3"], specimen: "Useful products!", fonts: ["--font-instrument"], themeColor: "#ffe14d" },
  { id: "glass", name: "Glass Aurora", note: "Frosted panels, soft light.", group: "classic", swatch: ["#07071a", "#a58bff", "#2fd6a1"], specimen: "Useful products.", fonts: ["--font-fraunces", "--font-instrument"], themeColor: "#07071a" },
  { id: "swiss", name: "Swiss Grid", note: "Stark, precise, one red.", group: "classic", swatch: ["#ffffff", "#111111", "#d9211a"], specimen: "Useful products.", fonts: ["--font-instrument"], themeColor: "#ffffff" },
  { id: "arcade", name: "Arcade", note: "Neon on black.", group: "classic", swatch: ["#08040f", "#ff3ea5", "#2ff3ff"], specimen: "USEFUL PRODUCTS", fonts: [], themeColor: "#08040f" },
] as const satisfies readonly SiteSkin[];

export type SkinKey = (typeof SITE_SKINS)[number]["id"];
export const DEFAULT_SKIN: SkinKey = "living-galaxy";
/** The large cards in the switcher, in order: the flagship, then the three identities. */
export const LEAD_SKINS = SITE_SKINS.filter((s) => s.group !== "classic");
/** The three identities, in switcher order. */
export const IDENTITY_SKINS = SITE_SKINS.filter((s) => s.group === "identity");
/** The older skins, shown under "More skins". */
export const CLASSIC_SKINS = SITE_SKINS.filter((s) => s.group === "classic");
export const isSkin = (v: unknown): v is SkinKey => typeof v === "string" && SITE_SKINS.some((s) => s.id === v);
/** html[data-kind] is "identity" for the three identities and "classic" for the rest, so shared rules need one short selector. */
export const kindOf = (id: string): SkinKind => (skinMeta(id).group === "identity" ? "identity" : "classic");
export const skinMeta = (id: string) => SITE_SKINS.find((s) => s.id === id) ?? SITE_SKINS[0];

export const STORAGE_KEY = "mg-skin-v2";
/** The skin that older standalone pages (and the preserved "classic" chrome around them) always use. */
export const LEGACY_SKIN: SkinKey = "workshop";
/** Pages that carry their own older styles keep the classic look. */
export const LEGACY_PREFIXES = /^\/(coaching|ai-receptionist|shop|ads|studio|lab|v)(\/|$)/;
/** Visitor-chosen skin: ?skin=default (or reset) forgets the saved choice and returns to the default look. */
export const RESET_SKIN_VALUES = ["default", "reset"] as const;

/**
 * Runs in <head> before first paint. Always sets data-skin (never leaves it off) from, in order:
 * a shareable ?skin= link (which is also saved), the saved choice, then the default look. Legacy routes also use Workshop.
 * Never throws: blocked storage only means the choice is not remembered.
 */
export const SKIN_BOOT_SCRIPT = `(function(){var d=document.documentElement,v=${JSON.stringify(DEFAULT_SKIN)};try{var ok=${JSON.stringify(SITE_SKINS.map((s) => s.id))},T=${JSON.stringify(Object.fromEntries(SITE_SKINS.map((s) => [s.id, s.themeColor])))},q=new URLSearchParams(location.search).get("skin"),s=null,c=null;
try{if(q==="default"||q==="reset"){localStorage.removeItem("${STORAGE_KEY}")}else if(q&&ok.indexOf(q)>-1){localStorage.setItem("${STORAGE_KEY}",q)}s=localStorage.getItem("${STORAGE_KEY}")}catch(e){}
c=q&&ok.indexOf(q)>-1?q:s;if(c&&ok.indexOf(c)>-1)v=c;if(${LEGACY_PREFIXES}.test(location.pathname))v=${JSON.stringify(LEGACY_SKIN)};
var m=document.querySelector&&document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",T[v])}catch(e){}d.setAttribute("data-skin",v);d.setAttribute("data-kind",${JSON.stringify(Object.fromEntries(SITE_SKINS.map((s) => [s.id, kindOf(s.id)])))}[v]||"classic")})();`;
