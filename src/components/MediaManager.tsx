"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addMedia, deleteMedia } from "@/app/actions/media";
import { Alert } from "@/components/Alert";
import { compressImage, IMAGE_TYPES, MAX_RAW_IMAGE_BYTES, MAX_VIDEO_BYTES, VIDEO_TYPES } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";
import type { MediaKind } from "@/lib/types";

export interface MediaItem {
  id: string;
  url: string;
  kind: MediaKind;
}

const KIND_LABEL: Record<MediaKind, string> = {
  photo: "Photo",
  serial_photo: "Serial-number photo",
  video: "Video",
};

export function MediaManager({ equipmentId, items }: { equipmentId: string; items: MediaItem[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [, startTransition] = useTransition();
  const photoInput = useRef<HTMLInputElement>(null);
  const serialInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  const photos = items.filter((i) => i.kind !== "video");
  const hasSerial = items.some((i) => i.kind === "serial_photo");
  const enough = photos.length >= 2 && hasSerial;

  async function upload(kind: MediaKind, fileList: FileList | null, input: HTMLInputElement | null) {
    const files = Array.from(fileList ?? []);
    if (input) input.value = ""; // lets the same file be chosen again later
    if (files.length === 0) return;

    setBusy(true);
    setMessage(null);
    const supabase = createClient();
    let added = 0;

    try {
      for (const file of files) {
        let body: Blob = file;
        let contentType = file.type;
        let ext: string;

        if (kind === "video") {
          if (!VIDEO_TYPES.includes(file.type)) throw new Error("Videos must be MP4 or WebM files.");
          if (file.size > MAX_VIDEO_BYTES) throw new Error("That video is larger than 50 MB. Upload a link instead.");
          ext = file.type === "video/webm" ? "webm" : "mp4";
        } else {
          if (!IMAGE_TYPES.includes(file.type)) throw new Error("Photos must be JPG, PNG or WebP files.");
          if (file.size > MAX_RAW_IMAGE_BYTES) throw new Error("That photo is too large.");
          body = await compressImage(file);
          contentType = "image/jpeg";
          ext = "jpg";
        }

        // Folder = equipment id. The storage rules only allow editors of that item's lab.
        const path = `${equipmentId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("equipment-media").upload(path, body, { contentType });
        if (error) throw new Error("The upload was refused. Check that you are assigned to this lab.");

        const result = await addMedia(equipmentId, kind, path);
        if (result.error) throw new Error(result.error);
        added += 1;
      }
      setMessage({ kind: "ok", text: added === 1 ? "File added." : `${added} files added.` });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "The upload failed." });
    } finally {
      setBusy(false);
      startTransition(() => router.refresh());
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Remove this file?")) return;
    setBusy(true);
    setMessage(null);
    const result = await deleteMedia(id);
    setBusy(false);
    setMessage(result.error ? { kind: "error", text: result.error } : { kind: "ok", text: "File removed." });
    startTransition(() => router.refresh());
  }

  return (
    <section aria-labelledby="media-title" className="card flex flex-col gap-4 p-5">
      <div>
        <h2 id="media-title" className="text-base font-semibold">
          Photos and video
        </h2>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
          Each item needs at least two photos, including a clear close-up of the serial number. Photos are shrunk in
          your browser before upload.
        </p>
      </div>

      <div
        className={`rounded-lg px-3 py-2 text-sm font-medium ${
          enough ? "bg-[#DDF2E7] text-[#0A4A30]" : "bg-[#FDEBCB] text-[#5C3300]"
        }`}
      >
        {photos.length} photo{photos.length === 1 ? "" : "s"} · serial-number photo: {hasSerial ? "yes" : "missing"}
        {enough ? " · requirement met" : " · more needed"}
      </div>

      {message && <Alert kind={message.kind}>{message.text}</Alert>}

      {items.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((m) => (
            <li key={m.id} className="overflow-hidden rounded-lg border border-line bg-white">
              {m.kind === "video" ? (
                <video src={m.url} controls preload="metadata" className="h-28 w-full bg-black object-contain" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.url} alt={KIND_LABEL[m.kind]} loading="lazy" className="h-28 w-full object-cover" />
              )}
              <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                <span className="text-xs font-medium">{KIND_LABEL[m.kind]}</span>
                <button
                  type="button"
                  onClick={() => remove(m.id)}
                  disabled={busy}
                  className="min-h-[44px] px-2 text-xs font-semibold text-[#8A1C1C] underline disabled:opacity-50"
                  aria-label={`Remove ${KIND_LABEL[m.kind].toLowerCase()}`}
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => photoInput.current?.click()} className="btn btn-secondary">
          Add photo
        </button>
        <button type="button" disabled={busy} onClick={() => serialInput.current?.click()} className="btn btn-secondary">
          Add serial-number photo
        </button>
        <button type="button" disabled={busy} onClick={() => videoInput.current?.click()} className="btn btn-quiet">
          Add video
        </button>
        {busy && (
          <span role="status" className="flex min-h-[44px] items-center text-sm text-muted">
            Working…
          </span>
        )}
      </div>

      {/* capture="environment" opens the back camera on phones; gallery stays available. */}
      <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload("photo", e.target.files, e.target)} />
      <input ref={serialInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => upload("serial_photo", e.target.files, e.target)} />
      <input ref={videoInput} type="file" accept="video/mp4,video/webm" hidden onChange={(e) => upload("video", e.target.files, e.target)} />
      <p className="text-[12.5px] text-muted">Allowed: JPG, PNG, WebP photos and MP4 or WebM video up to 50 MB.</p>
    </section>
  );
}
