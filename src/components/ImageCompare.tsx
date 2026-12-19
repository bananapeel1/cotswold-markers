"use client";

import { useState } from "react";

interface ImageCompareProps {
  beforeLabel?: string;
  afterLabel?: string;
  beforeImage?: string;
  afterImage?: string;
  title?: string;
}

export default function ImageCompare({
  beforeLabel = "Summer",
  afterLabel = "Winter",
  beforeImage,
  afterImage,
  title = "Seasons",
}: ImageCompareProps) {
  const [position, setPosition] = useState(50);

  // Hide entirely when no seasonal images uploaded
  if (!beforeImage && !afterImage) return null;

  const hasImages = beforeImage || afterImage;

  return (
    <section className="px-4 space-y-3">
      {title && (
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="material-symbols-outlined text-primary">
            compare
          </span>
          <h3 className="font-headline font-bold text-lg">{title}</h3>
        </div>
      )}

      <div className="group relative w-full aspect-[4/3] rounded-md overflow-hidden select-none bg-surface-container">
        {/* "Before" image */}
        <div className="absolute inset-0 bg-surface-container-high flex items-center justify-center">
          {beforeImage ? (
            <img src={beforeImage} alt={beforeLabel} className="w-full h-full object-cover" />
          ) : (
            <div className="text-center text-secondary">
              <span aria-hidden="true" className="material-symbols-outlined text-4xl block mb-2">wb_sunny</span>
              <p className="text-xs font-bold">{beforeLabel}</p>
              <p className="text-xs">Upload in admin</p>
            </div>
          )}
        </div>

        {/* "After" image with clip */}
        <div
          className="absolute inset-0 bg-surface-container flex items-center justify-center"
          style={{ clipPath: `inset(0 0 0 ${position}%)` }}
        >
          {afterImage ? (
            <img src={afterImage} alt={afterLabel} className="w-full h-full object-cover" />
          ) : (
            <div className="text-center text-secondary">
              <span aria-hidden="true" className="material-symbols-outlined text-4xl block mb-2">ac_unit</span>
              <p className="text-xs font-bold">{afterLabel}</p>
              <p className="text-xs">Upload in admin</p>
            </div>
          )}
        </div>

        {/* Slider handle (drawn; the range input below does the work) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 w-1 bg-white shadow-lg z-10"
          style={{ left: `${position}%`, transform: "translateX(-50%)" }}
        >
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 bg-white rounded-full shadow-xl flex items-center justify-center group-has-[:focus-visible]:ring-4 group-has-[:focus-visible]:ring-primary">
            <span aria-hidden="true" className="material-symbols-outlined text-primary text-sm">
              swap_horiz
            </span>
          </div>
        </div>

        {/* A native range input over the photo: drag, tap, touch and arrow
            keys all work, and screen readers announce it as a slider.
            pan-y keeps vertical page scrolling when a thumb starts here. */}
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(position)}
          onChange={(e) => setPosition(Number(e.target.value))}
          aria-label={`Compare ${beforeLabel.toLowerCase()} and ${afterLabel.toLowerCase()}`}
          aria-valuetext={`${Math.round(position)}% ${beforeLabel.toLowerCase()}`}
          className="absolute inset-0 z-30 h-full w-full cursor-col-resize opacity-0 [touch-action:pan-y]"
        />

        {/* Labels */}
        <span className="absolute top-3 left-3 bg-on-surface/60 text-white text-[11px] font-bold uppercase tracking-widest px-2 py-1 rounded-full z-20">
          {beforeLabel}
        </span>
        <span className="absolute top-3 right-3 bg-on-surface/60 text-white text-[11px] font-bold uppercase tracking-widest px-2 py-1 rounded-full z-20">
          {afterLabel}
        </span>
      </div>

      <p className="text-xs text-secondary text-center">
        {hasImages ? `Slide to compare ${beforeLabel.toLowerCase()} and ${afterLabel.toLowerCase()} views` : "Seasonal photos — upload via admin panel"}
      </p>
    </section>
  );
}
