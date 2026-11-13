"use client";

import { useActionState } from "react";
import { requestAccess } from "@/app/actions/account";
import { Alert } from "@/components/Alert";
import { SubmitButton } from "@/components/SubmitButton";
import type { FormState } from "@/lib/types";

export function AccountForm({
  fullName,
  requestedRole,
  note,
}: {
  fullName: string;
  requestedRole: string;
  note: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(requestAccess, {});
  return (
    <form action={action} className="card flex flex-col gap-4 p-5">
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && <Alert kind="ok">{state.ok}</Alert>}

      <div>
        <label htmlFor="full_name" className="label">
          Full name
        </label>
        <input id="full_name" name="full_name" required minLength={2} maxLength={120} defaultValue={fullName} className="input" autoComplete="name" />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="label">Access you need</legend>
        <label className="card flex min-h-[48px] items-center gap-3 px-3">
          <input type="radio" name="requested_role" value="technician" defaultChecked={requestedRole !== "lecturer"} required />
          <span className="text-sm">
            <strong>TO / Instructor</strong>
            <span className="block text-[13px] text-muted">Add and edit equipment in my labs, record inspections</span>
          </span>
        </label>
        <label className="card flex min-h-[48px] items-center gap-3 px-3">
          <input type="radio" name="requested_role" value="lecturer" defaultChecked={requestedRole === "lecturer"} />
          <span className="text-sm">
            <strong>Lecturer</strong>
            <span className="block text-[13px] text-muted">View all labs, inspection history and exports</span>
          </span>
        </label>
      </fieldset>

      <div>
        <label htmlFor="note" className="label">
          Which lab(s) do you look after? <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="note" name="note" rows={2} maxLength={300} defaultValue={note} className="input" />
      </div>

      <SubmitButton pendingText="Sending…">Send request</SubmitButton>
    </form>
  );
}
