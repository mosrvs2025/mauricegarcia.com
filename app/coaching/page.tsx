import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI tools & coding coaching",
  description: "One-to-one with Maurice Moe. Learn tools like Claude Code on your own project.",
};

export default function CoachingPage() {
  return <>
    <section className="studio-wrap studio-section">
      <p className="eyebrow">One-to-one coaching / Learn by doing</p>
      <div className="section-heading">
        <h1 className="display text-5xl leading-tight sm:text-7xl">Your idea.<br/><em>Your hands on the tools.</em></h1>
        <p>Build it yourself, with me next to you. A real project, tools like Claude Code, one useful step at a time.</p>
      </div>
      <Link className="btn btn-fill" href="/connect">Tell me what you want to learn ↗</Link>
    </section>
    <section className="work-section"><div className="studio-wrap studio-section">
      <p className="eyebrow">Bring your curiosity. Bring your project.</p>
      <h2 className="display mt-5 text-4xl sm:text-5xl">Less guessing.<br/>More understanding.</h2>
      <div className="offer-grid mt-10">{[
        ["01", "Get started", "Make sense of the tools, set up a practical workflow, and turn a vague idea into a small, clear first task."],
        ["02", "Build together", "Work through a page, feature, or everyday workflow. Learn how to explain what you want and review what the AI produces."],
        ["03", "Get unstuck", "Bring an existing project. Walk through the issue together, test a focused change, and understand what to try next."],
      ].map(([n, title, description]) => <article className="offer-card" key={n}><p className="eyebrow">{n}</p><h3 className="display">{title}</h3><p>{description}</p></article>)}</div>
    </div></section>
    <section className="studio-wrap studio-section">
      <div className="section-heading"><p className="eyebrow">A session with a purpose</p><h2 className="display">Start where you are.<br/>Leave with a next step.</h2><p>We pick a goal that fits your level and work through it together.</p></div>
      <div className="process-list">{[
        ["01", "Tell me your goal", "Share what you want to make, what tools you have tried, and where you feel stuck. Beginners are welcome."],
        ["02", "Agree on the plan", "I’ll suggest what to tackle first. We set a time and sort out any tool accounts you’ll need."],
        ["03", "Work through it together", "Ask questions as we go. We finish with a recap and concrete next steps you can practice on your own."],
      ].map(([n, title, description]) => <div key={n}><span>{n}</span><div><h3>{title}</h3><p>{description}</p></div></div>)}</div>
    </section>
    <section className="studio-wrap faq-section"><div><p className="eyebrow">Before a session</p><h2 className="display">A few things<br/>to know.</h2></div><div>{[
      ["Do I need to know how to code?", "No. Tell me your starting point so we can choose an appropriate goal. More experienced builders can bring a specific project or question."],
      ["What tools can we work with?", "Claude Code and practical AI-assisted building workflows are a starting point. Tell me which tools you want to use, and I’ll confirm whether I can help before we book."],
      ["Will we finish my entire project in one session?", "We agree on a focused goal that fits the session. Larger projects may need more time; any follow-up work is agreed separately."],
      ["Can you just build it for me instead?", "Yes. Tell me what you need. I can also build it and then walk you through how it works."],
    ].map(([q, a]) => <details key={q}><summary>{q}<span>+</span></summary><p>{a}</p></details>)}</div></section>
    <section className="closing-cta"><div className="studio-wrap"><p className="eyebrow">Let’s work on your idea</p><h2 className="display">Learn something.<br/><em>Make something.</em></h2><Link className="btn btn-fill" href="/connect">Ask about coaching ↗</Link></div></section>
  </>;
}
