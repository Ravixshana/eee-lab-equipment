"use client";

import { useActionState } from "react";
import { submitReport } from "@/app/actions/reports";
import { Alert } from "@/components/Alert";
import { SubmitButton } from "@/components/SubmitButton";
import { REPORT_TYPES } from "@/lib/report";
import type { FormState } from "@/lib/types";

export function ReportForm({ asset }: { asset: string }) {
  const [state, action] = useActionState<FormState, FormData>(submitReport, {});

  if (state.ok) {
    return (
      <div className="flex flex-col gap-4">
        <Alert kind="ok">{state.ok}</Alert>
        <a href="/catalogue" className="btn btn-secondary self-start">
          Back to the catalogue
        </a>
      </div>
    );
  }

  return (
    <form action={action} className="card flex flex-col gap-4 p-5">
      {state.error && <Alert kind="error">{state.error}</Alert>}

      <div>
        <label htmlFor="type" className="label">
          What is the problem?
        </label>
        <select id="type" name="type" required defaultValue="" className="input">
          <option value="" disabled>
            Choose one
          </option>
          {REPORT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="asset" className="label">
          Asset ID <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="asset"
          name="asset"
          defaultValue={asset}
          className="input font-mono"
          placeholder="EEE-ELX-DSO-001"
          maxLength={60}
          autoCapitalize="characters"
        />
        <span className="hint">Printed next to the QR code. Leave empty if the label is missing.</span>
      </div>

      <div>
        <label htmlFor="details" className="label">
          Details
        </label>
        <textarea
          id="details"
          name="details"
          required
          minLength={5}
          maxLength={900}
          rows={4}
          className="input"
          placeholder="Which lab, which bench, what you saw"
        />
      </div>

      <div>
        <label htmlFor="contact" className="label">
          Your email or phone <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="contact" name="contact" className="input" maxLength={200} autoComplete="email" />
        <span className="hint">Only if you want a reply. Staff can see it.</span>
      </div>

      {/* Spam trap: hidden from people, often filled in by bots. */}
      <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Leave this empty</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <SubmitButton pendingText="Sending…">Send report</SubmitButton>
    </form>
  );
}
