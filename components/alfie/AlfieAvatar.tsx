import { useId } from "react";

/** Alfie, drawn from the Ultimate+ app icon: an obsidian sphere with white pill eyes and a small smile, on a mint-to-violet tile. */
export function AlfieAvatar({ className = "" }: { className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg className={`alfie-av ${className}`.trim()} viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--alfie-a)" /><stop offset=".52" stopColor="var(--alfie-b)" /><stop offset="1" stopColor="var(--alfie-c)" /></linearGradient>
        <radialGradient id={`${id}o`} cx=".36" cy=".26" r=".85"><stop offset="0" stopColor="var(--alfie-orb)" /><stop offset="1" stopColor="var(--alfie-orb-deep)" /></radialGradient>
      </defs>
      <rect width="400" height="400" rx="96" fill={`url(#${id}t)`} />
      <circle cx="200" cy="200" r="160" fill={`url(#${id}o)`} stroke="var(--alfie-rim)" strokeOpacity=".5" strokeWidth="7" />
      <path d="M86 142C100 104 128 77 166 63" fill="none" stroke="var(--alfie-eye)" strokeOpacity=".38" strokeWidth="19" strokeLinecap="round" />
      <g className="alfie-face">
        <g className="alfie-eyes" fill="var(--alfie-eye)"><rect x="133" y="114" width="66" height="105" rx="33" /><rect x="239" y="114" width="66" height="105" rx="33" /></g>
        <path d="M187 256q33 54 66 0" fill="none" stroke="var(--alfie-eye)" strokeWidth="17" strokeLinecap="round" />
      </g>
    </svg>
  );
}
