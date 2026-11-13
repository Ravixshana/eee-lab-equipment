"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";

const UUID = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
const ASSET = "[A-Za-z0-9][A-Za-z0-9-]{2,39}";

/**
 * Pulls the equipment id out of whatever the QR code contained. Only the id is
 * used; we always navigate inside this app, never to an address from the code.
 */
function equipmentKey(text: string): string | null {
  const trimmed = text.trim();
  try {
    const m = new URL(trimmed).pathname.match(new RegExp(`^/equipment/(${UUID}|${ASSET})/?$`));
    if (m) return m[1];
  } catch {
    // not a URL: maybe a bare id
  }
  if (new RegExp(`^(${UUID}|${ASSET})$`).test(trimmed)) return trimmed;
  return null;
}

export function Scanner() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const stop = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRunning(false);
  }, []);

  useEffect(() => stop, [stop]);

  async function start() {
    setMessage(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage("This browser cannot open the camera here. Use your phone's camera app to scan the label instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      setRunning(true);

      const tick = () => {
        const v = videoRef.current;
        const canvas = canvasRef.current;
        if (!v || !canvas) return;
        if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
          const scale = Math.min(1, 640 / v.videoWidth);
          canvas.width = Math.round(v.videoWidth * scale);
          canvas.height = Math.round(v.videoHeight * scale);
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
            if (code?.data) {
              const key = equipmentKey(code.data);
              if (key) {
                stop();
                router.push(`/equipment/${encodeURIComponent(key)}`);
                return;
              }
              setMessage("That QR code is not an equipment label from this app.");
            }
          }
        }
        frameRef.current = requestAnimationFrame(tick);
      };
      frameRef.current = requestAnimationFrame(tick);
    } catch {
      setMessage("The camera could not be opened. Allow camera access in your browser, or use your phone's camera app.");
      stop();
    }
  }

  function manual(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("asset") ?? "");
    const key = equipmentKey(value) ?? (/^[A-Za-z0-9-]{3,40}$/.test(value.trim()) ? value.trim() : null);
    if (key) router.push(`/equipment/${encodeURIComponent(key)}`);
    else setMessage("Enter an asset ID like EEE-ELX-DSO-001.");
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="card overflow-hidden">
        <div className="relative aspect-[4/3] w-full bg-nav">
          <video ref={videoRef} muted playsInline className={`h-full w-full object-cover ${running ? "" : "hidden"}`} />
          {!running && (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-nav-text">
              The camera is off
            </div>
          )}
          {running && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-[18%] rounded-xl border-2 border-white/80" />
          )}
        </div>
        <canvas ref={canvasRef} className="hidden" />
        <div className="flex flex-wrap gap-3 p-4">
          {running ? (
            <button type="button" onClick={stop} className="btn btn-quiet">
              Stop camera
            </button>
          ) : (
            <button type="button" onClick={start} className="btn btn-primary">
              Start camera
            </button>
          )}
        </div>
      </div>

      {message && (
        <p role="status" className="rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm">
          {message}
        </p>
      )}

      <form onSubmit={manual} className="card flex flex-col gap-3 p-4">
        <label htmlFor="asset" className="label mb-0">
          Or type the asset ID printed on the label
        </label>
        <div className="flex gap-2">
          <input id="asset" name="asset" className="input font-mono" placeholder="EEE-ELX-DSO-001" autoCapitalize="characters" />
          <button type="submit" className="btn btn-secondary">
            Open
          </button>
        </div>
      </form>
    </div>
  );
}
