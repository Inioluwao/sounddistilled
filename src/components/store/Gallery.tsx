"use client";

import { useState } from "react";

/** Main photo with thumbnails underneath; picking a thumbnail shows it large. */
export function Gallery({ images, name }: { images: { url: string; alt: string | null }[]; name: string }) {
  const [index, setIndex] = useState(0);
  if (images.length === 0) {
    return (
      <div className="gallery-main gallery-empty">
        <span>No photo yet</span>
      </div>
    );
  }
  const current = images[Math.min(index, images.length - 1)];
  return (
    <div className="gallery">
      <div className="gallery-main">
        <a href={current.url} className="gallery-zoom">
          <img src={current.url} alt={current.alt || name} />
          <span className="visually-hidden"> (open the full-size photo)</span>
        </a>
      </div>
      {images.length > 1 && (
        <ul className="gallery-thumbs" aria-label="More photos">
          {images.map((img, i) => (
            <li key={img.url}>
              <button type="button" onClick={() => setIndex(i)} aria-pressed={i === index} aria-label={`Show photo ${i + 1} of ${images.length}`}>
                <img src={img.url} alt="" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
