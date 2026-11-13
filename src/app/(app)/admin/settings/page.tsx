import type { Metadata } from "next";
import { addCategory, addLab, saveSettings } from "@/app/actions/admin";
import { Alert } from "@/components/Alert";
import { Flash } from "@/components/Flash";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRole } from "@/lib/auth";
import { first } from "@/lib/ids";
import { getSettings, listCategories, listLabs } from "@/lib/queries";

export const metadata: Metadata = { title: "Settings" };

type Params = Promise<Record<string, string | string[] | undefined>>;

export default async function SettingsPage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(["admin"], "/admin/settings");

  const [settings, labs, categories] = await Promise.all([getSettings(supabase), listLabs(supabase), listCategories(supabase)]);
  const domains = (settings.allowed_email_domains ?? "").trim();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-semibold leading-tight">Settings</h1>
        <p className="text-sm text-muted">Department-wide rules for accounts, editing and inspections.</p>
      </div>

      <Flash done={first(sp.done)} error={first(sp.error)} />

      {domains === "" && (
        <Alert kind="error">
          Sign-up is open to <strong>any</strong> email address. Enter the university email domain below so only
          university addresses can request an account.
        </Alert>
      )}

      <form action={saveSettings} className="card flex flex-col gap-6 p-5 sm:p-6">
        <div>
          <label htmlFor="allowed_email_domains" className="label">
            University email domain(s)
          </label>
          <input
            id="allowed_email_domains"
            name="allowed_email_domains"
            type="text"
            defaultValue={domains}
            placeholder="example.ac.lk"
            className="input"
            autoComplete="off"
          />
          <span className="hint">
            Separate several domains with commas. Only these addresses can sign up. Include your own domain or you
            could not sign in again.
          </span>
        </div>

        <div>
          <label htmlFor="inspection_interval_days" className="label">
            Inspection interval (days)
          </label>
          <input
            id="inspection_interval_days"
            name="inspection_interval_days"
            type="number"
            min={1}
            max={366}
            defaultValue={settings.inspection_interval_days ?? "31"}
            className="input max-w-[160px]"
          />
          <span className="hint">An item is marked overdue when its last inspection is older than this. 31 is monthly.</span>
        </div>

        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="lecturers_can_edit"
            defaultChecked={settings.lecturers_can_edit === "true"}
            className="mt-0.5 h-5 w-5 flex-none"
          />
          <span className="flex flex-col">
            <span className="text-sm font-semibold">Let lecturers edit equipment records</span>
            <span className="hint !mt-0.5">Off by default. Lecturers can always view and export every lab.</span>
          </span>
        </label>

        <div>
          <SubmitButton>Save settings</SubmitButton>
        </div>
      </form>

      <section aria-labelledby="labs-heading" className="card flex flex-col gap-4 p-5 sm:p-6">
        <h2 id="labs-heading" className="text-base font-semibold">
          Labs
        </h2>
        <ul className="flex flex-col">
          {labs.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 border-t border-line py-2.5 text-sm first:border-t-0">
              <span className="font-semibold">{l.name}</span>
              <span className="font-mono text-[12.5px] text-muted">{l.code}</span>
            </li>
          ))}
        </ul>
        <form action={addLab} className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
          <div className="min-w-[200px] flex-[2_1_220px]">
            <label htmlFor="lab-name" className="label">
              New lab name
            </label>
            <input id="lab-name" name="name" type="text" required maxLength={80} className="input" />
          </div>
          <div className="w-[120px]">
            <label htmlFor="lab-code" className="label">
              Code
            </label>
            <input id="lab-code" name="code" type="text" required maxLength={6} placeholder="PWR" className="input font-mono uppercase" />
          </div>
          <SubmitButton className="btn btn-secondary" pendingText="Adding…">
            Add lab
          </SubmitButton>
        </form>
        <span className="hint !mt-0">
          The code appears in asset IDs, such as EEE-<strong>ELX</strong>-DSO-001. 2 to 6 capital letters or digits.
          Codes cannot be changed after labels are printed.
        </span>
      </section>

      <section aria-labelledby="cats-heading" className="card flex flex-col gap-4 p-5 sm:p-6">
        <h2 id="cats-heading" className="text-base font-semibold">
          Equipment categories
        </h2>
        <ul className="flex flex-col">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 border-t border-line py-2.5 text-sm first:border-t-0">
              <span className="font-semibold">{c.name}</span>
              <span className="font-mono text-[12.5px] text-muted">{c.code}</span>
            </li>
          ))}
        </ul>
        <form action={addCategory} className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
          <div className="min-w-[200px] flex-[2_1_220px]">
            <label htmlFor="cat-name" className="label">
              New category name
            </label>
            <input id="cat-name" name="name" type="text" required maxLength={80} className="input" />
          </div>
          <div className="w-[120px]">
            <label htmlFor="cat-code" className="label">
              Code
            </label>
            <input id="cat-code" name="code" type="text" required maxLength={6} placeholder="LCR" className="input font-mono uppercase" />
          </div>
          <SubmitButton className="btn btn-secondary" pendingText="Adding…">
            Add category
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}
