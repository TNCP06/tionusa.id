"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import type { GalleryImage } from "@/lib/format";

interface GalleryGridProps {
  images: GalleryImage[];
  /** Optional array of all gallery images for continuous Lightbox navigation across pages. */
  allImages?: GalleryImage[];
  /** CSS class for the grid container. Defaults to "gallery". */
  className?: string;
}

export function GalleryGrid({ images, allImages, className }: GalleryGridProps) {
  const lightboxImages = allImages || images;
  const [active, setActive] = useState<number | null>(null);

  const openImage = (item: GalleryImage) => {
    const idx = lightboxImages.findIndex((img) => img.url === item.url);
    setActive(idx !== -1 ? idx : 0);
  };

  const close = useCallback(() => setActive(null), []);
  const prev = useCallback(
    () => setActive((i) => (i !== null ? (i - 1 + lightboxImages.length) % lightboxImages.length : null)),
    [lightboxImages.length],
  );
  const next = useCallback(
    () => setActive((i) => (i !== null ? (i + 1) % lightboxImages.length : null)),
    [lightboxImages.length],
  );

  useEffect(() => {
    if (active === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [active, close, prev, next]);

  if (images.length === 0) return null;

  const current = active !== null ? lightboxImages[active] : null;

  return (
    <>
      <div className={className || "gallery"}>
        {images.map((img, i) => (
          <button
            key={i}
            className={`gallery-item${img.nearSquare ? " gallery-item--square" : ""}`}
            onClick={() => openImage(img)}
            type="button"
            aria-label={`View ${img.alt || img.caption || "image"}`}
          >
            <img
              src={img.url}
              srcSet={img.srcSet}
              sizes="(max-width: 700px) 100vw, (max-width: 1200px) 50vw, 640px"
              alt={img.alt || ""}
              loading="lazy"
              decoding="async"
            />
            {img.caption || img.subcaption ? (
              <span className="gallery-item-caption">
                {img.caption ? (
                  <span className="gallery-item-title mono">{img.caption}</span>
                ) : null}
                {img.subcaption ? (
                  <span className="gallery-item-sub">{img.subcaption}</span>
                ) : null}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {current !== null && active !== null ? (
        <div
          className="lightbox"
          onClick={close}
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
        >
          <button
            className="lightbox-close"
            onClick={close}
            type="button"
            aria-label="Close"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18" /><path d="m6 6 12 12" />
            </svg>
          </button>
          {lightboxImages.length > 1 ? (
            <>
              <button
                className="lightbox-nav lightbox-prev"
                onClick={(e) => { e.stopPropagation(); prev(); }}
                type="button"
                aria-label="Previous image"
              >
                ←
              </button>
              <button
                className="lightbox-nav lightbox-next"
                onClick={(e) => { e.stopPropagation(); next(); }}
                type="button"
                aria-label="Next image"
              >
                →
              </button>
            </>
          ) : null}
          <img
            className="lightbox-img"
            src={current.url}
            alt={current.alt || ""}
            onClick={(e) => e.stopPropagation()}
          />
          <div className="lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <div className="lightbox-caption-block">
              {current.caption ? (
                <span className="lightbox-title">{current.caption}</span>
              ) : null}
              {current.subcaption ? (
                <span className="lightbox-sub">{current.subcaption}</span>
              ) : null}
            </div>
            <div className="lightbox-actions">
              {lightboxImages.length > 1 ? (
                <span className="lightbox-counter mono">
                  {String(active + 1).padStart(2, "0")} / {String(lightboxImages.length).padStart(2, "0")}
                </span>
              ) : null}
              {current.slug ? (
                <Link
                  href={`/portfolio/${current.slug}`}
                  className="lightbox-detail-btn"
                >
                  View Case Study →
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
