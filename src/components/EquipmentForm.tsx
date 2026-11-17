"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createEquipment, suggestAssetId, updateEquipment } from "@/app/actions/equipment";
import { Alert } from "@/components/Alert";
import { SubmitButton } from "@/components/SubmitButton";
import { STATUSES, STATUS_LABEL, type Category, type EquipmentOverview, type FormState, type Lab } from "@/lib/types";

interface Props {
  mode: "create" | "edit";
  labs: Lab[];
  categories: Category[];
  initial?: EquipmentOverview;
}

export function EquipmentForm({ mode, labs, categories, initial }: Props) {
  const action =
    mode === "edit" && initial ? updateEquipment.bind(null, initial.id) : createEquipment;
  const [state, formAction] = useActionState<FormState, FormData>(action, {});

  const [labId, setLabId] = useState(initial?.lab_id ?? labs[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(initial?.category_id ?? "");
  const [assetId, setAssetId] = useState(initial?.asset_id ?? "");
  const [suggesting, setSuggesting] = useState(false);
  const touched = useRef(false);

  const isOther = categories.find((c) => c.id === categoryId)?.code === "OTH";

  async function suggest() {
    if (!labId || !categoryId) return;
    setSuggesting(true);
    const next = await suggestAssetId(labId, categoryId);
    setSuggesting(false);
    if (next) setAssetId(next);
  }

  // New items: fill in the next free asset ID until the user types their own.
  useEffect(() => {
    if (mode !== "create" || touched.current || !labId || !categoryId) return;
    let cancelled = false;
    suggestAssetId(labId, categoryId).then((next) => {
      if (!cancelled && next && !touched.current) setAssetId(next);
    });
    return () => {
      cancelled = true;
    };
  }, [mode, labId, categoryId]);

  return (
    <form action={formAction} className="card flex flex-col gap-7 p-5 sm:p-6">
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && <Alert kind="ok">{state.ok}</Alert>}

      <section className="flex flex-col gap-4">
        <h2 className="text-base font-semibold">Identity</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className="label">
              Equipment name
            </label>
            <input id="name" name="name" required maxLength={120} defaultValue={initial?.name} className="input" placeholder="e.g. Digital Storage Oscilloscope" />
          </div>
          <div>
            <label htmlFor="category_id" className="label">
              Category
            </label>
            <select
              id="category_id"
              name="category_id"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="input"
            >
              <option value="" disabled>
                Choose a category
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {isOther && (
            <div className="sm:col-span-2">
              <label htmlFor="custom_category" className="label">
                Category name (for &quot;Other&quot;)
              </label>
              <input id="custom_category" name="custom_category" maxLength={80} defaultValue={initial?.custom_category ?? ""} className="input" />
            </div>
          )}

          <div>
            <label htmlFor="asset_id" className="label">
              Asset ID
            </label>
            {mode === "edit" ? (
              <>
                <input id="asset_id" value={assetId} readOnly className="input bg-surface font-mono" />
                <span className="hint">The asset ID is printed on labels, so it cannot be changed here.</span>
              </>
            ) : (
              <>
                <div className="flex gap-2">
                  <input
                    id="asset_id"
                    name="asset_id"
                    required
                    maxLength={40}
                    value={assetId}
                    onChange={(e) => {
                      touched.current = true;
                      setAssetId(e.target.value.toUpperCase());
                    }}
                    className="input font-mono"
                    placeholder="EEE-ELX-DSO-001"
                    autoCapitalize="characters"
                  />
                  <button type="button" onClick={suggest} disabled={suggesting || !labId || !categoryId} className="btn btn-quiet">
                    Suggest
                  </button>
                </div>
                <span className="hint">Must be unique. The next free number is suggested once you choose a lab and category.</span>
              </>
            )}
          </div>
          <div>
            <label htmlFor="serial_number" className="label">
              Serial number
            </label>
            <input id="serial_number" name="serial_number" maxLength={80} defaultValue={initial?.serial_number ?? ""} className="input font-mono" placeholder="As printed on the instrument" />
          </div>
          <div>
            <label htmlFor="manufacturer" className="label">
              Manufacturer <span className="font-normal text-muted">(optional)</span>
            </label>
            <input id="manufacturer" name="manufacturer" maxLength={80} defaultValue={initial?.manufacturer ?? ""} className="input" />
          </div>
          <div>
            <label htmlFor="model" className="label">
              Model <span className="font-normal text-muted">(optional)</span>
            </label>
            <input id="model" name="model" maxLength={80} defaultValue={initial?.model ?? ""} className="input" />
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-base font-semibold">Location and status</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="lab_id" className="label">
              Lab
            </label>
            <select id="lab_id" name="lab_id" required value={labId} onChange={(e) => setLabId(e.target.value)} className="input">
              {labs.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <span className="hint">Only labs you manage are listed.</span>
          </div>
          <div>
            <label htmlFor="location_detail" className="label">
              Place in lab <span className="font-normal text-muted">(optional)</span>
            </label>
            <input id="location_detail" name="location_detail" maxLength={120} defaultValue={initial?.location_detail ?? ""} className="input" placeholder="e.g. Bench 3 or Shelf A" />
          </div>
          <div>
            <label htmlFor="status" className="label">
              Status
            </label>
            <select id="status" name="status" required defaultValue={initial?.status ?? "available"} className="input">
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-base font-semibold">Usage video and notes</h2>
        <div>
          <label htmlFor="usage_video_url" className="label">
            Usage video or instruction link <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="usage_video_url" name="usage_video_url" type="url" maxLength={500} defaultValue={initial?.usage_video_url ?? ""} className="input" placeholder="https://" />
          <span className="hint">You can also upload a video file after saving.</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="public_note" className="label">
              Public status note
            </label>
            <textarea id="public_note" name="public_note" rows={3} maxLength={500} defaultValue={initial?.public_note ?? ""} className="input" />
            <span className="hint">Students see this on the equipment page.</span>
          </div>
          <div>
            <label htmlFor="staff_note" className="label">
              Staff-only note
            </label>
            <textarea id="staff_note" name="staff_note" rows={3} maxLength={1000} defaultValue={initial?.staff_note ?? ""} className="input" />
            <span className="hint">Visible to signed-in staff only.</span>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Link href="/staff" className="btn btn-quiet">
          {mode === "create" ? "Cancel" : "Back to equipment list"}
        </Link>
        <SubmitButton>{mode === "create" ? "Save and add photos" : "Save changes"}</SubmitButton>
      </div>
    </form>
  );
}
