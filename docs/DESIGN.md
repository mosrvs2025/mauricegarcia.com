# Design system: Living Galaxy, and three identities

The site has one component tree and eleven skins. **Living Galaxy** is the default and leads the switcher, followed by three first-class **identities**; seven older skins stay available under "More skins". Everything is driven by `<html data-skin="…" data-kind="identity|classic">`. Nothing is cloned per skin.

## Living Galaxy (the default)

`living-galaxy` takes its palette from the Ultimate+ app: a deep void, emerald-teal aurora, violet-indigo nebulae and starlight. Two ideas carry it.

- **One sky.** `components/GalaxyBackdrop.tsx` is a fixed, decorative layer: two small textures painted by `scripts/galaxy-nebula.py` (about 15 KB each, one per orientation) with CSS stars. Only `transform` and `opacity` animate, it stands still under reduced motion, and other skins never download it. Over it, `components/GalaxyWater.tsx` fades in a touchable WebGL sky ported from Ultimate's own galaxy shader (`lib/galaxy/`): taps send out rings of water that bend the nebula and stars, drags (also the ones that scroll the page, followed by `touchmove`) leave a glowing wake that fades in about two seconds and has a brightness ceiling so text stays readable, and the stars part with pointer or tilt. It takes its colours from the `--g-*` tokens, only listens passively (the layer stays `pointer-events:none`), sits under `.gx-veil` so text stays readable, and caps its pixels. The painted sky remains for reduced motion, forced colours and browsers without WebGL.
- **One material.** Every card is the same smoked glass: `--glass` (a sheen over a translucent fill), a 1px `--g-hair` hairline and a lit top edge (`--glass-edge`). Hover lifts it and catches light; press gives a little. Real `backdrop-filter` is kept to a few surfaces (header, hero reel, contact form, Alfie, the phone rail), because blurring a dozen cards over a moving sky is what makes phones stutter.

Type is Bricolage Grotesque for display and Instrument Sans for text. Section labels are sentence case. It uses the two-column hero (`data-kind="classic"`). Values are the `--g-*` tokens in `app/tokens.css`; recipes are in `app/galaxy.css`. The live strip, flagship grid and Alfie appear in every skin (`app/alfie.css`).

## The three identities

They are **different interface compositions, not token swaps**: each has its own navigation geometry, hero arrangement, project layout, material and motion. The approved spec is [`docs/redesign/spec.md`](redesign/spec.md); the before screenshots are in `docs/redesign/before/` and the after set in `docs/redesign/after/`.

| Identity (`data-skin`) | Design system | Fonts (next/font) | Navigation | Hero | Work |
| --- | --- | --- | --- | --- | --- |
| **SOFTWORKS** `open-case` | Architectural neumorphism: one matte ceramic surface lit from the top left | Manrope 700/800 + DM Sans 400/600 | Docked vertical instrument rail (left) with raised icon-label controls; the current page is pressed in. Rounded top dock below 1100px | 7/5 split: statement and one raised CTA left, three raised project modules stacked right (a sideways rail on phones) | Raised tiles, screenshots in recessed frames, labels engraved in inset channels, 96px rhythm |
| **MERCURY** `rogue-instrument` | Liquid chrome / glossy UI on dark enamel | Syne 700/800 + Space Grotesk 400/500 | Floating horizontal chrome capsule with a liquid indicator that slides to the hovered or current link | Full-bleed 70/30 poster: massive headline with chrome emphasis, a CSS liquid-metal form, intro below | Near full-width chrome showcase, then an asymmetric editorial grid with alternating image/text; reflective horizon rules |
| **PARALLAX** `unauthorized-manual` | Spatial glass architecture | Outfit 600/700 + IBM Plex Sans 400/500 | Slim floating glass rail (right) with a bright internal bar on the current page. Frosted top bar below 1100px | A stage of three overlapping depth planes: dimmed featured visual (back), frosted selected-work panel (middle), headline on a translucent surface (front) | Staggered bento with controlled overlap and varied elevation; cards are an image plane plus a separate frosted metadata plane |

The ids are older than the names. They are kept so shared `?skin=` links and saved choices keep working.

Older skins: `workshop` (the default before Living Galaxy, shown as "Workshop (classic)"), `paper`, `terminal`, `pop`, `glass`, `swiss`, `arcade`. They keep their own looks, typography and the older two-column hero with the `HomeShowcase` reel.

## Where things live

| File | Job |
| --- | --- |
| `lib/skin.ts` | Skin registry (ids, names, swatches, fonts, theme colours), default, legacy rules, and `SKIN_BOOT_SCRIPT` |
| `lib/skin-client.ts` | `applySkin` (cross-fade via View Transitions, instant under reduced motion), font warm-up, `useSkin` |
| `app/layout.tsx` | next/font setup. Only Bricolage Grotesque and Instrument Sans (Living Galaxy, the default) are preloaded; every other face is `preload: false` and only the weights the spec names are requested |
| `app/tokens.css` | `--brand-*` source values and the semantic `--j-*` tokens for each identity (the only place identity colours are written) |
| `app/identities.css` | Material primitives and the three compositions. Sections: shared pieces, shared identity base, SOFTWORKS, MERCURY, PARALLAX, motion and fallbacks |
| `app/skins.css` | Switcher UI and the seven older skins' overrides |
| `components/Header.tsx` | One navigation tree; the identities give it different geometry. Also drives MERCURY's liquid indicator |
| `components/HeroWork.tsx` | The three lead projects as one list, arranged per identity |
| `components/DepthDrift.tsx` | PARALLAX pointer drift (fine pointers only, up to 12px, off under reduced motion) |
| `components/ContactActions.tsx` | Email me / Copy email, used in the navigation, the phone rail and `/connect` |
| `components/ConnectForm.tsx` | The contact form |
| `components/launcher/`, `app/launcher.css` | The Ultimate launcher demo: recording and hands-on sandbox ([`LAUNCHER_DEMO.md`](LAUNCHER_DEMO.md)) |

### Material primitives

`.j-surface`, `.j-inset`, `.j-pressable` and `.j-scene` are shared class names with a recipe per identity (and no effect in the classic skins). The same recipes are applied to the existing card classes (`.j-panel`, `.j-cap`, `.j-tile-link`, `.wd-link` …) so every page picks up the material.

- SOFTWORKS: `--sw-raise` (12px shade down-right, 12px light up-left), `--sw-inset`, `--sw-press`. Hover lifts 2px over 180ms; press drops 2px and inverts the shadow over 120ms.
- MERCURY: `--mc-chrome` (specular highlight over a surface-to-accent gradient), `--mc-edge`, `--mc-drop`, `--mc-horizon`. A narrow specular sweep crosses prominent surfaces on hover (380ms). Images scale at most 1.025.
- PARALLAX: `--px-glass` with `backdrop-filter: blur(24px) saturate(140%)` on bounded surfaces only, an optical edge highlight on `::before`, and three elevations (`--px-edge-far`, `--px-edge`, `--px-edge-near`). Text is never blurred.

### How a skin is chosen

`SKIN_BOOT_SCRIPT` runs in `<head>` before first paint and always sets `data-skin` (and `data-kind`), from the shareable `?skin=<id>` link, then the saved choice (`localStorage["mg-skin"]`), then the default. `?skin=default` forgets the saved choice. Legacy routes (`coaching`, `ai-receptionist`, `shop`, `ads`, `studio`, `lab`, `v`) always show `workshop`; on those pages the switcher saves the choice and takes the visitor home to see it. Alt+Shift+S opens the switcher; 1 to 4 pick a look while it is open. The server renders `data-skin="living-galaxy"`, so with JavaScript off the site is Living Galaxy.

### Adding or changing a skin

1. Add it to `SITE_SKINS` in `lib/skin.ts` (and to the expected lists in `tests/portfolio.test.ts`, `tests/motion.test.ts` and `tests/guardrails.test.ts`).
2. Define its tokens in `app/tokens.css` or `app/skins.css`: `--j-bg`, `--j-surface`, `--j-text`, `--j-muted`, `--j-line`, `--j-line-strong`, `--j-accent`, `--j-accent-ink`, `--j-link`, `--j-play`, the status tokens and, for identities, `--j-light`, `--j-shadow` (colours, not shadow values) and the type tokens.
3. Give it an intro palette in `lib/motion.ts` (`INTRO_CSS`).
4. For an identity, build its composition first (navigation geometry, hero slots, work arrangement), then its material. `tests/redesign.test.ts` checks that the three keep distinct geometry.

## Contact

One flow. Every "Work with me", "Start a project" or contact link opens `/connect`: "Let's build something.", the two shortcuts (Email me, Copy email), and a form with one prompt ("What do you have in mind?"), a required message (10 to 3,000 characters), a required email and an optional name behind a small disclosure. It posts to `/api/contact` (Resend, fixed sender, the visitor only as a validated `replyTo`, honeypot, origin check, link-flood and rate limits, no message bodies in logs). Success is shown only after the server confirms; failure keeps the message and offers a direct email link.

Shortcuts elsewhere: on wide screens the Email/Copy pair sits in the navigation; on phones a fixed two-button rail sits above the safe area, and pages get bottom padding so nothing hides behind it. The rail and the Playground are not shown on `/connect`.

## The cabinet

Right under the home hero: nine drawers labelled only with a "What if" question (`components/Cabinet.tsx`, `lib/cabinet.ts`, `app/cabinet.css`). Seven hold a project you can open, one (Pipeline CRM) is locked because it is a client's private system, and the last is empty for the visitor's own idea. Each opened drawer names the project, shows its maturity and says "the catch". To change one, edit `lib/cabinet.ts`; `tests/cabinet.test.ts` checks that it is a listed project and that the question doesn't name it.

- **Dark plate** (`components/DarkPlate.tsx`): what a project with no public picture shows instead of an empty box. The words under the light are things the project really handles.
- **Sparks** (`lib/spark.ts`, `components/SparkLink.tsx`): "I want something like this" and similar links start the visitor's message at `/connect`. The text sits in `sessionStorage`, is read once, stays editable, and is never put in a URL or analytics. The form itself is unchanged.

## Permanent design rules

1. **Composition before surface.** If two identities share hero proportions, card arrangement and navigation geometry, the work is not done, however good the materials look.
2. **Tokens only.** Components and stylesheets use the `--j-*` tokens; hex values live in `app/tokens.css` and `app/skins.css`. `tests/redesign.test.ts` fails on a raw colour in `app/identities.css`.
3. **Colour, shadow, transparency and highlight never carry state alone.** Current pages are also bold, underlined, pressed or barred; copied states change their label; errors have text.
4. **Motion reveals, demonstrates or responds.** SOFTWORKS 8px/320ms reveals, MERCURY 480–650ms staggered entrances, PARALLAX far-to-near scale. No loops, bounces or glow pulses. Reduced motion removes depth and nonessential transforms.
5. **Decorative layers are decoration.** The liquid form, back plane, atmosphere and indicators are `aria-hidden`, take no pointer input, and are hidden in forced-colours mode.
6. **Keep the weird stuff weird.** The Playground, black hole, alternate skins and games keep their surprises.
7. **Every annotation says something true.** A `CaseAnnotation` must state its `source` and must not present unverified information as verified.
8. **Accessibility is part of the visual system.** 4.5:1 text, 3:1 large text and component boundaries, a visible 3px `:focus-visible` ring in every identity, 44px targets, logical focus order whatever the visual arrangement, no horizontal scroll at 320px or 200% zoom.

## Floating controls and numerals

- **Floating controls.** The Playground (`.play-dock`) is the only floating control. On phones it rides above the contact rail (`--float-bottom` is lifted while `.cx-rail` is present). `FloatGuard` fades it out while anything marked `data-float-clear` is in the bottom 88px of the screen. To protect new content from being covered, add `data-float-clear` to it.
- **"Stay curious."** has two triggers for one dialog: inline in the hero curiosity row on wide screens, and under the byline at 900px and below.
- **Numerals.** Counters (`.j-num`, `.cf-no`, section numbers) use `--font-num` with `tabular-nums lining-nums`.
- **Contrast.** `tests/polish.test.ts` asserts that link, muted and body text meet 4.5:1 on each identity's background and surface.

## Screenshots

`node scripts/capture-redesign.cjs` (against a running server) writes the redesign's after set to `docs/redesign/after/`, named like the before set, plus grayscale comparisons. `node scripts/capture-identities.cjs` writes the homepage, a project page and a writing page per identity to `docs/screenshots/identity/<id>/`.
