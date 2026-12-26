import type { Metadata } from "next";
import Link from "next/link";
import { ConnectForm } from "@/components/ConnectForm";
import { ContactActions } from "@/components/ContactActions";

export const metadata: Metadata = { title: "Work with me", description: "Tell Maurice Moe what you want to build. A few lines and an email address are enough. Hiring, résumé requests and hellos welcome too." };

/**
 * The one contact page. Every "Work with me", "Start a project" or contact link on the site comes here. Older links may
 * still carry ?intent=, ?service= or ?project=; they open this same page, and the visitor's message supplies the context.
 */
export default function ConnectPage() {
  return (
    <div className="studio-wrap connect-page">
      <header className="j-page-head connect-head">
        <p className="eyebrow">Work with me</p>
        <h1 className="display">Let&apos;s build something.</h1>
        <p className="lede">Tell me what you have in mind. Rough is fine.</p>
        <p>Hiring, or just saying hello? Same inbox. If you want a résumé, ask for it in your message; I don&apos;t post one here.</p>
        <ContactActions variant="page" />
        <p style={{ marginTop: 22 }}><Link className="j-link j-arrow" href="/services">See what I build</Link></p>
      </header>
      <section className="connect-panel j-surface" data-float-clear aria-label="Send a message">
        <ConnectForm />
      </section>
    </div>
  );
}
