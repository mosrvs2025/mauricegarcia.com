import { GalaxyWater } from "@/components/GalaxyWater";

/**
 * The living nebula behind the Living Galaxy skin. The painted sky (two small textures from scripts/galaxy-nebula.py, with
 * CSS-drawn stars) shows first; GalaxyWater then fades a touchable WebGL sky in over it, under the veil that keeps text
 * readable. The painted sky is all there is for reduced motion or without WebGL, and neither renders in other skins
 * (app/galaxy.css). It never takes a pointer event.
 */
export function GalaxyBackdrop() {
  return <div className="galaxy" aria-hidden="true"><i className="gx-cloud" /><i className="gx-glow" /><i className="gx-stars" /><i className="gx-stars gx-twinkle" /><GalaxyWater /><i className="gx-veil" /></div>;
}
