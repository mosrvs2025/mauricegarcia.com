"use client";

import { useId, useState } from "react";

/**
 * Illustrates Squeeze's Original / Squeezed comparison. The sizes come from the Ultimate changelog
 * (552 MB → 23.3 MB), not from a measurement run for this site.
 */
export function SqueezeCompare() {
  const id = useId();
  const [split, setSplit] = useState(50);
  return (
    <div className="sq-compare">
      <div className="sq-compare-stage" style={{ ["--sq-split" as string]: `${split}%` }}>
        <div className="sq-pane sq-original">
          <span>Original</span>
          <strong>552 MB</strong>
        </div>
        <div className="sq-pane sq-squeezed">
          <span>Squeezed</span>
          <strong>23.3 MB</strong>
        </div>
        <div className="sq-handle" aria-hidden="true" />
      </div>
      <label className="sq-slider-label" htmlFor={id}>Original vs Squeezed</label>
      <input
        id={id}
        className="sq-slider"
        type="range"
        min={8}
        max={92}
        value={split}
        onChange={(e) => setSplit(Number(e.target.value))}
        aria-valuemin={8}
        aria-valuemax={92}
        aria-valuenow={split}
        aria-valuetext={`${split}% original, ${100 - split}% squeezed`}
      />
      <p className="j-muted sq-compare-note">Example from the Ultimate changelog: a squeeze whose size readout fell from 552 MB to 23.3 MB. Results depend on the clip and the phone&apos;s encoder.</p>
    </div>
  );
}
