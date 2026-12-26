/**
 * Career facts shown on the home page. A stat is displayed only when its status is "confirmed":
 * the owner stated it in their own words and it is safe to say publicly (no client names, no NDA figures).
 * Leave dollar figures "pending" until the owner supplies an exact, defensible number.
 */
export type Stat = { value: string; label: string; status: "confirmed" | "pending"; note: string };

export const career = {
  headline: "Over a decade in fintech. It shows in the work.",
  story: [
    "Over a decade as a Fraud Prevention Specialist at Galileo Financial Technologies: fraud investigations, SAR preparation, and AML/BSA support. Bilingual in English and Spanish. Based in Southern California (Greater LA, Long Beach and Camarillo).",
    "In fintech, software has to be right, secure and fast, and a mistake costs real money.",
    "That's where I sharpened my skills in AI and automation: turning slow, manual, error-prone work into systems that run on their own. Same discipline now, whether it's business software or a game.",
  ],
};

export const careerStats: Stat[] = [
  { value: "Over a decade", label: "in fintech", status: "confirmed", note: "Owner stated, 2026-10-31." },
  { value: "", label: "in fraud prevented", status: "pending", note: "Owner mentioned fraud savings in the millions; awaiting an exact figure that can be said publicly." },
  { value: "", label: "saved for businesses", status: "pending", note: "Owner mentioned savings in the billions; awaiting an exact, attributable figure." },
];

export const confirmedStats = () => careerStats.filter((s) => s.status === "confirmed" && s.value);

/** The roles the owner is open to, in his own words. Shown on the home page strip and used by Alfie. */
export const openRoles = {
  line: "Fraud prevention, AML, AI operations and operations. Greater LA / Long Beach or remote.",
} as const;
