"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { recordInspection, type InspectionState } from "@/app/actions/inspections";
import { Alert } from "@/components/Alert";
import { SubmitButton } from "@/components/SubmitButton";
import { compressImage, IMAGE_TYPES, MAX_RAW_IMAGE_BYTES } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";
import { RESULTS, RESULT_LABEL, STATUSES, STATUS_LABEL, type Status } from "@/lib/types";

const EVIDENCE_MAX = 10 * 1024 * 1024;

export function InspectionForm({
  equipmentId,
  today,
  currentStatus,
}: {
  equipmentId: string;
  today: string;
  currentStatus: Status;
}) {
  const router = useRouter();

  // The browser uploads the evidence file straight to storage first, then the
  // server action only receives its path. (Files never pass through the server.)
  const [state, formAction] = useActionState<InspectionState, FormData>(async (prev, formData) => {
    const file = formData.get("evidence");
    formData.delete("evidence");

    let uploadedPath: string | null = null;
    if (file instanceof File && file.size > 0) {
      const supabase = createClient();
      try {
        let body: Blob = file;
        let contentType = file.type;
        let ext: string;
        if (file.type === "application/pdf") {
          if (file.size > EVIDENCE_MAX) return { error: "The PDF is larger than 10 MB." };
          ext = "pdf";
        } else if (IMAGE_TYPES.includes(file.type)) {
          if (file.size > MAX_RAW_IMAGE_BYTES) return { error: "That photo is too large." };
          body = await compressImage(file);
          contentType = "image/jpeg";
          ext = "jpg";
        } else {
          return { error: "Attach a JPG, PNG, WebP photo or a PDF." };
        }
        const path = `${equipmentId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("inspection-evidence").upload(path, body, { contentType });
        if (error) return { error: "The attachment was refused. Check that you are assigned to this lab." };
        uploadedPath = path;
      } catch (e) {
        return { error: e instanceof Error ? e.message : "The attachment could not be uploaded." };
      }
    }

    if (uploadedPath) formData.set("evidence_path", uploadedPath);
    return recordInspection(equipmentId, prev, formData);
  }, {});

  useEffect(() => {
    if (state.ok && state.href) router.push(state.href);
  }, [state, router]);

  return (
    <form action={formAction} className="card flex flex-col gap-5 p-5 sm:p-6">
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && <Alert kind="ok">{state.ok}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="inspected_on" className="label">
            Test date
          </label>
          <input id="inspected_on" name="inspected_on" type="date" required defaultValue={today} max={today} className="input" />
        </div>
        <div>
          <label htmlFor="status_after" className="label">
            Status after inspection
          </label>
          <select id="status_after" name="status_after" defaultValue="" className="input">
            <option value="">Keep current ({STATUS_LABEL[currentStatus]})</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="label">Result</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {RESULTS.map((r, i) => (
            <label key={r} className="card flex min-h-[48px] cursor-pointer items-center gap-2 px-3 has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
              <input type="radio" name="result" value={r} required defaultChecked={i === 0} />
              <span className="text-sm">{RESULT_LABEL[r]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="notes" className="label">
          Notes
        </label>
        <textarea id="notes" name="notes" rows={3} maxLength={1000} className="input" placeholder="Condition, faults found, calibration done" />
      </div>

      <div>
        <label htmlFor="evidence" className="label">
          Photo or PDF of the test <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="evidence" name="evidence" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="input py-2" />
        <span className="hint">Photos are shrunk before upload. PDF up to 10 MB.</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <span className="text-[13px] text-muted">Saved as a new record. Earlier inspections are kept.</span>
        <div className="flex gap-3">
          <Link href={`/staff/equipment/${equipmentId}/history`} className="btn btn-quiet">
            Cancel
          </Link>
          <SubmitButton pendingText="Saving…">Save inspection</SubmitButton>
        </div>
      </div>
    </form>
  );
}
