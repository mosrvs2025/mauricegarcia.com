/**
 * Carries an idea from a button elsewhere on the site into the contact form, so nobody starts from a blank box.
 * It stays in this tab's sessionStorage, is read once, and is never sent anywhere until the visitor presses Send.
 */
const KEY = "mg-spark";
export const SPARK_MAX = 600;

export function saveSpark(text: string) {
  try { sessionStorage.setItem(KEY, text.slice(0, SPARK_MAX)); } catch { /* storage blocked: the form just opens empty */ }
}

export function takeSpark(): string {
  try {
    const text = sessionStorage.getItem(KEY) ?? "";
    sessionStorage.removeItem(KEY);
    return text.slice(0, SPARK_MAX);
  } catch { return ""; }
}

export const sparkFor = (title: string) => `I was looking at ${title} on your site, and I'd like to talk about something along those lines.\n\nWhat I have in mind: `;

/** The visitor's own "What if…", tidied so a pasted "what if" isn't doubled. */
export function sparkFromIdea(idea: string) {
  const text = idea.trim().replace(/^what\s+if\s+/i, "").replace(/[\s?.]+$/, "").slice(0, 200);
  return text ? `What if ${text}?\n\n` : "";
}
