import type { Metadata, Viewport } from "next";
import { Archivo_Black, Bricolage_Grotesque, DM_Sans, Fraunces, IBM_Plex_Sans, Instrument_Sans, Manrope, Public_Sans, Saira_Condensed, Space_Grotesk } from "next/font/google";
import { ActionTracker } from "@/components/ActionTracker";
import { AlfieAssistant } from "@/components/AlfieAssistant";
import { Analytics } from "@/components/Analytics";
import { EngagementTracker } from "@/components/EngagementTracker";
import { Footer } from "@/components/Footer";
import { GalaxyBackdrop } from "@/components/GalaxyBackdrop";
import { Header } from "@/components/Header";
import { IntroOverlay } from "@/components/IntroOverlay";
import { VercelTelemetry } from "@/components/VercelTelemetry";
import { Playground } from "@/components/play/Playground";
import { ContactRail } from "@/components/ContactActions";
import { FloatGuard } from "@/components/FloatGuard";
import { isPreviewBuild } from "@/lib/content/visibility";
import { INTRO_BOOT_SCRIPT, INTRO_CSS } from "@/lib/motion";
import { DEFAULT_SKIN, SKIN_BOOT_SCRIPT, kindOf, skinMeta } from "@/lib/skin";
import { ldScript, personLd, websiteLd } from "@/lib/jsonld";
import { site } from "@/lib/site";
import "./globals.css";
import "./tokens.css";
import "./journal.css";
import "./skins.css";
import "./identities.css";
import "./motion.css";
import "./launcher.css";
import "./play.css";
import "./cabinet.css";
import "./galaxy.css";
import "./alfie.css";

/*
 * Fonts, all self-hosted by next/font, only the weights each look uses. Only the default look's two faces
 * (Living Galaxy: Bricolage Grotesque + Instrument Sans) are preloaded; every other face is declared but preload:false, so the
 * browser fetches it only when a visitor actually switches to a skin that uses it. Semantic tokens
 * (--font-display, --font-sans) are set per skin in app/tokens.css.
 */
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap", weight: ["700", "800"], preload: false });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", display: "swap", weight: ["400", "600"], preload: false });
const saira = Saira_Condensed({ subsets: ["latin"], variable: "--font-saira", display: "swap", weight: ["500", "600", "700", "800"], preload: false });
const plex = IBM_Plex_Sans({ subsets: ["latin"], variable: "--font-plex", display: "swap", weight: "variable", preload: false });
const archivoBlack = Archivo_Black({ subsets: ["latin"], variable: "--font-archivo-black", display: "swap", weight: "400", preload: false });
const publicSans = Public_Sans({ subsets: ["latin"], variable: "--font-public-sans", display: "swap", weight: "variable", preload: false });
// Space Grotesk is also used by the /lab Neo-Pop demo; load it once here so lab/fonts.ts can reuse the variable.
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", display: "swap", weight: ["400", "500"], preload: false });
// Workshop, Paper and Glass display face.
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap", axes: ["opsz"], preload: false });
// Living Galaxy (the default): the two faces a first visit needs, so they are the only ones preloaded.
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap", weight: "variable" });
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument", display: "swap" });
const fontVars = [manrope, dmSans, saira, plex, archivoBlack, publicSans, spaceGrotesk, fraunces, bricolage, instrument].map((f) => f.variable).join(" ");

export const viewport: Viewport = { themeColor: skinMeta(DEFAULT_SKIN).themeColor, colorScheme: "light dark" };

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: `%s · ${site.name}` },
  description: site.description,
  alternates: {
    canonical: "./",
    types: { "application/rss+xml": [{ url: "/writing/rss.xml", title: `${site.name}: writing` }, { url: "/updates/rss.xml", title: `${site.name}: updates` }, { url: "/build-log/feed.xml", title: `${site.name}: build log` }], "application/feed+json": [{ url: "/build-log/feed.json", title: `${site.name}: build log (JSON Feed)` }] },
  },
  openGraph: { title: site.title, description: site.description, url: "./", siteName: site.name, locale: "en_US", type: "website" },
  twitter: { card: "summary_large_image", title: site.title, description: site.description },
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVars} data-skin={DEFAULT_SKIN} data-kind={kindOf(DEFAULT_SKIN)} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKIN_BOOT_SCRIPT }} />
        <style dangerouslySetInnerHTML={{ __html: INTRO_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <GalaxyBackdrop />
        <IntroOverlay />
        <a href="#main" className="skip-link">Skip to content</a>
        <Analytics />
        <VercelTelemetry />
        <ActionTracker />
        <EngagementTracker />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldScript(personLd()) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldScript(websiteLd()) }} />
        {isPreviewBuild() && <div className="j-banner" role="status">Preview build: items marked “Proposed” await Maurice’s approval and are hidden on the live site.</div>}
        <Header />
        <main id="main" tabIndex={-1}>{children}</main>
        <Footer />
        <ContactRail />
        <Playground />
        <AlfieAssistant />
        <FloatGuard />
      </body>
    </html>
  );
}
