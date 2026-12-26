/**
 * The living nebula behind the Living Galaxy skin. Two small painted textures (scripts/galaxy-nebula.py) drift against
 * each other, with CSS-drawn stars on top. Only transform and opacity animate, so the browser composites it without
 * repainting; it stands still for reduced motion and is not rendered at all in other skins (app/galaxy.css).
 */
export function GalaxyBackdrop() {
  return <div className="galaxy" aria-hidden="true"><i className="gx-cloud" /><i className="gx-glow" /><i className="gx-stars" /><i className="gx-stars gx-twinkle" /><i className="gx-veil" /></div>;
}
