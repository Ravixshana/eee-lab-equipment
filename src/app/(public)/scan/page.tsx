import type { Metadata } from "next";
import { Scanner } from "./Scanner";

export const metadata: Metadata = { title: "Scan a QR label" };

export default function ScanPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Scan a QR label</h1>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">
          Point the camera at the label on the equipment. You can also use your phone&apos;s normal camera app, which
          opens the same page.
        </p>
      </div>
      <Scanner />
    </div>
  );
}
