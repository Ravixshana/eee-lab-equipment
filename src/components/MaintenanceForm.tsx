"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createMaintenance, updateMaintenance, type MaintenanceState } from "@/app/actions/maintenance";
import { Alert } from "@/components/Alert";
import { SubmitButton } from "@/components/SubmitButton";
import {
  MAINTENANCE_KINDS,
  MAINTENANCE_LABEL,
  STATUSES,
  STATUS_LABEL,
  type MaintenanceRecord,
} from "@/lib/types";

export interface EquipmentChoice {
  id: string;
  label: string;
}

interface Props {
  mode: "create" | "edit";
  today: string;
  /** Create: the items this person may record work for. */
  choices?: EquipmentChoice[];
  selectedId?: string;
  /** Edit: the record being changed, and the name of its item. */
  record?: MaintenanceRecord;
  itemLabel?: string;
}

export function MaintenanceForm({ mode, today, choices = [], selectedId = "", record, itemLabel }: Props) {
  const router = useRouter();
  const action = mode === "edit" && record ? updateMaintenance.bind(null, record.id) : createMaintenance;
  const [state, formAction] = useActionState<MaintenanceState, FormData>(action, {});

  useEffect(() => {
    if (state.ok && state.href) router.push(state.href);
  }, [state, router]);

  return (
    <form action={formAction} className="card flex flex-col gap-5 p-5 sm:p-6">
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && <Alert kind="ok">{state.ok}</Alert>}

      {mode === "create" ? (
        <div>
          <label htmlFor="equipment_id" className="label">
            Equipment
          </label>
          <select id="equipment_id" name="equipment_id" required defaultValue={selectedId} className="input">
            <option value="" disabled>
              Choose the equipment
            </option>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div>
          <span className="label">Equipment</span>
          <p className="text-[15px] font-semibold">{itemLabel}</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="kind" className="label">
            Type of work
          </label>
          <select id="kind" name="kind" required defaultValue={record?.kind ?? "repair"} className="input">
            {MAINTENANCE_KINDS.map((k) => (
              <option key={k} value={k}>
                {MAINTENANCE_LABEL[k]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="performed_on" className="label">
            Date of work
          </label>
          <input
            id="performed_on"
            name="performed_on"
            type="date"
            required
            defaultValue={record?.performed_on ?? today}
            max={today}
            className="input"
          />
        </div>
      </div>

      <div>
        <label htmlFor="description" className="label">
          What was done
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          required
          minLength={3}
          maxLength={1000}
          defaultValue={record?.description ?? ""}
          className="input"
          placeholder="Fault found, repair done, result"
        />
      </div>

      <div>
        <label htmlFor="parts_added" className="label">
          Parts or items added <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="parts_added"
          name="parts_added"
          rows={2}
          maxLength={500}
          defaultValue={record?.parts_added ?? ""}
          className="input"
          placeholder="e.g. 1 x 2A fuse, new probe lead"
        />
      </div>

      {mode === "create" && (
        <div>
          <label htmlFor="status_after" className="label">
            Equipment status after this work
          </label>
          <select id="status_after" name="status_after" defaultValue="" className="input">
            <option value="">Keep the current status</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <span className="hint">For example, choose Available when a repair is finished.</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <span className="text-[13px] text-muted">
          {mode === "edit" ? "Every change is kept in the history." : "You can edit this record later."}
        </span>
        <div className="flex gap-3">
          <Link href="/staff/maintenance" className="btn btn-quiet">
            Cancel
          </Link>
          <SubmitButton pendingText="Saving…">{mode === "edit" ? "Save changes" : "Save record"}</SubmitButton>
        </div>
      </div>
    </form>
  );
}