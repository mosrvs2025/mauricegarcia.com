import { site } from "@/lib/site";

const ATTR = {
  href: site.grokBotReferralUrl,
  rel: "sponsored noopener",
  target: "_blank",
} as const;

/** Shared Grok Bot referral link. The visible copy must stay honest and must not mention a referrer reward. */
export function GrokBotReferralLink({ children }: { children: React.ReactNode }) {
  return <a {...ATTR}>{children}</a>;
}

/** Quiet credit on the build log: this page was built with Grok Bot, plus an honest referral. */
export function BuildLogGrokCredit() {
  return (
    <p className="bl-built">
      Built with Grok Bot.{" "}
      <GrokBotReferralLink>Try Grok Bot — first 2 weeks free (referral link)</GrokBotReferralLink>
    </p>
  );
}

/** Muted footer credit. Same offer, shorter so it sits under the copyright. */
export function FooterGrokCredit() {
  return (
    <p className="j-muted j-footer-built">
      Built with <GrokBotReferralLink>Grok Bot</GrokBotReferralLink>
      {" — first 2 weeks free (referral link)."}
    </p>
  );
}
