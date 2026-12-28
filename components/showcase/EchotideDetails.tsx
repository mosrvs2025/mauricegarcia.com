"use client";
import { useRef } from "react";
import type { Release } from "@/lib/showcase/release";

export function EchotideDetails({ release, onOpen }: { release: Release; onOpen: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className="sc-echo">
      <ul className="sc-echo-chips" aria-label={`ECHOTIDE ${release.major} highlights`}>
        {release.chips.map((chip) => <li key={chip}>{chip}</li>)}
      </ul>
      <button type="button" className="sc-echo-more" aria-haspopup="dialog" onClick={() => { onOpen(); dialog.current?.showModal(); }}>
        Explore ECHOTIDE {release.major} <span aria-hidden="true">+</span>
      </button>
      <dialog ref={dialog} className="sc-echo-dialog" aria-labelledby="sc-echo-title"
        onKeyDown={(e) => e.stopPropagation()}
        onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <div className="sc-echo-panel">
          <div className="sc-echo-top">
            <h2 id="sc-echo-title">ECHOTIDE <span className="sc-tag">{release.tag}</span></h2>
            <button type="button" className="sc-ghost" onClick={() => dialog.current?.close()}>Close</button>
          </div>
          <p>A cross-scale sandbox RPG. What you change as an atom, a planet or a star carries into every living world.</p>
          <h3>What&apos;s new in {release.major}</h3>
          <dl>
            {release.highlights.map((h) => <div key={h.text}>{h.title && <dt>{h.title}</dt>}<dd>{h.text}</dd></div>)}
          </dl>
          <h3>Also in ECHOTIDE</h3>
          <dl>
            <div><dt>Quantum Forge</dt><dd>Smash particles as an atom and forge elements that light up a neon reef, open seafloor vents and make hunters grow.</dd></div>
            <div><dt>Terraforming and supernovas</dt><dd>Pull the Moon, start hurricanes, drop meteors, bring an ice age or a tropical bloom. Trigger a supernova and its gold rains down to the atom.</dd></div>
            <div><dt>Combat, Echo Bond and God mode</dt><dd>Time a perfect dodge to stop time, then counter or become your attacker. Rescue animals to bond with them, earn mutations, or unlock every mutation in God mode.</dd></div>
            <div><dt>Abyssal mode</dt><dd>Turn off the light and map the darkness with sonar.</dd></div>
            <div><dt>A wilder living world</dt><dd>Sharks hunt the reef and orca pods hunt together. Follow events and animal voices in the wild feed, now with richer animal sounds heard through an underwater filter.</dd></div>
            <div><dt>Controls</dt><dd>One rail switches between every creature and scale. Play with cleaner mobile controls or an Xbox controller with rumble.</dd></div>
          </dl>
          <h3>Eras and creatures</h3>
          <dl>
            <div><dt>Modern Ocean</dt><dd>Dolphin, orca, shark, octopus, giant squid and more, across Bahamas, Japan, Norway, Brazil and Australia.</dd></div>
            <div><dt>Savanna &amp; Forest</dt><dd>Hunt as a lion or map a cave by echo as a bat.</dd></div>
            <div><dt>Late Cretaceous</dt><dd>Become a T-Rex, Velociraptor, Pteranodon or Mosasaurus.</dd></div>
            <div><dt>3D Creature Lab</dt><dd>Design your own animal and see how it survives in each biome.</dd></div>
          </dl>
          <a className="sc-cta" href="/showcase/echotide" data-track="demo_visit">Play ECHOTIDE {release.major} <span aria-hidden="true">↗</span></a>
        </div>
      </dialog>
    </div>
  );
}
