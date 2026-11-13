"use client";

import { useState } from "react";

export interface GalleryItem {
  url: string;
  kind: "photo" | "serial_photo" | "video";
  caption: string | null;
}

const KIND_LABEL: Record<GalleryItem["kind"], string> = {
  photo: "Photo",
  serial_photo: "Serial number",
  video: "Video",
};

/** Big picture plus thumbnails. Videos play in place. */
export function Gallery({ items, alt }: { items: GalleryItem[]; alt: string }) {
  const [index, setIndex] = useState(0);

  if (items.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-field bg-white text-sm text-muted">
        No photos yet
      </div>
    );
  }

  const current = items[Math.min(index, items.length - 1)];
  return (
    <div className="flex flex-col gap-2.5">
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        {current.kind === "video" ? (
          <video src={current.url} controls preload="metadata" className="h-60 w-full bg-black object-contain sm:h-80" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={current.url}
            alt={current.caption || `${alt} (${KIND_LABEL[current.kind].toLowerCase()})`}
            className="h-60 w-full object-contain sm:h-80"
          />
        )}
      </div>
      {items.length > 1 && (
        <ul className="grid grid-cols-4 gap-2.5">
          {items.map((it, i) => (
            <li key={it.url}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show ${KIND_LABEL[it.kind].toLowerCase()} ${i + 1} of ${items.length}`}
                aria-pressed={i === index}
                className={`relative h-[72px] w-full overflow-hidden rounded-lg border-2 bg-surface ${
                  i === index ? "border-accent" : "border-line"
                }`}
              >
                {it.kind === "video" ? (
                  <span className="flex h-full items-center justify-center text-xs font-semibold text-ink">▶ Video</span>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                )}
                <span className="absolute inset-x-0 bottom-0 bg-black/65 px-1 py-0.5 text-[10.5px] font-medium text-white">
                  {KIND_LABEL[it.kind]}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
