import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/Alert";
import { Flash } from "@/components/Flash";
import { StatusBadge } from "@/components/StatusBadge";
import { getEditableLabs, requireStaff } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { first } from "@/lib/ids";
import { labsTitle } from "@/lib/labs";
import { attentionReason, listCategories, listLabs, listOverview, mediaProblem } from "@/lib/queries";
import { STATUSES, STATUS_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Lab equipment" };

type Params = Promise<Record<string, string | string[] | undefined>>;
const SHOW_MAX = 200;

function Stat({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="card flex flex-col gap-1 px-4 py-3.5">
      <span className="text-[13px] text-muted">{label}</span>
      <span className={`font-mono text-2xl font-medium ${warn && value > 0 ? "text-[#7A4300]" : ""}`}>{value}</span>
    </div>
  );
}

export default async function StaffHome({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const { supabase, profile } = await requireStaff("/staff");

  const [editable, labs, all, categories] = await Promise.all([
    getEditableLabs(supabase, profile),
    listLabs(supabase),
    listOverview(supabase),
    listCategories(supabase),
  ]);

  const canEdit = editable.length > 0;
  // Maintenance records are for technical officers (and admins), not lecturers.
  const canMaintain = canEdit && (profile.role === "technician" || profile.role === "admin");
  const editableIds = new Set(editable.map((l) => l.id));
  // People without edit rights (for example lecturers) see every lab, read only.
  const scopeLabs = canEdit ? editable : labs;
  const scopeIds = new Set(scopeLabs.map((l) => l.id));

  const labParam = first(sp.lab);
  const activeLab = scopeLabs.find((l) => l.id === labParam) ?? null;
  const q = first(sp.q).trim();
  const status = first(sp.status);
  const category = first(sp.category);

  const inScope = all.filter((e) => scopeIds.has(e.lab_id) && (!activeLab || e.lab_id === activeLab.id));
  const needle = q.toLowerCase();
  const rows = inScope.filter(
    (e) =>
      (!status || e.status === status) &&
      (!category || e.category_id === category) &&
      (!needle ||
        [e.name, e.asset_id, e.serial_number ?? "", e.manufacturer ?? "", e.model ?? ""].some((v) =>
          v.toLowerCase().includes(needle)
        ))
  );
  const shown = rows.slice(0, SHOW_MAX);

  const dueCount = inScope.filter((e) => e.inspection_due).length;
  const downCount = inScope.filter((e) => e.status === "under_maintenance" || e.status === "out_of_service").length;
  const mediaCount = inScope.filter((e) => mediaProblem(e)).length;

  const labLink = (id?: string) => (id ? `/staff?lab=${id}` : "/staff");
  const filtered = !!(q || status || category);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-semibold leading-tight">{activeLab ? activeLab.name : profile.role === "technician" ? labsTitle(editable) : "My labs"}</h1>
          <p className="text-sm text-muted">
            {canEdit
              ? "You can add and edit equipment in these labs."
              : "You have view access. Equipment can only be edited by technical officers assigned to a lab."}
          </p>
        </div>
        {canEdit && (
          <Link
            href={activeLab ? `/staff/equipment/new?lab=${activeLab.id}` : "/staff/equipment/new"}
            className="btn btn-primary"
          >
            + Add equipment
          </Link>
        )}
      </div>

      <Flash done={first(sp.done)} error={first(sp.error)} />

      {profile.role === "technician" && !canEdit && (
        <Alert kind="info">
          No lab is assigned to your account yet. Ask a department admin to assign your lab, then reload this page.
        </Alert>
      )}

      {scopeLabs.length > 1 && (
        <nav aria-label="Labs" className="flex flex-wrap gap-2">
          <Link
            href={labLink()}
            aria-current={!activeLab ? "page" : undefined}
            className={`btn ${!activeLab ? "border-[1.5px] border-accent bg-accent-soft text-ink" : "btn-quiet"}`}
          >
            All {canEdit ? "my " : ""}labs
          </Link>
          {scopeLabs.map((l) => (
            <Link
              key={l.id}
              href={labLink(l.id)}
              aria-current={activeLab?.id === l.id ? "page" : undefined}
              className={`btn ${activeLab?.id === l.id ? "border-[1.5px] border-accent bg-accent-soft text-ink" : "btn-quiet"}`}
            >
              {l.name}
            </Link>
          ))}
        </nav>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Equipment" value={inScope.length} />
        <Stat label="Inspection due or never done" value={dueCount} warn />
        <Stat label="Under maintenance or out of service" value={downCount} warn />
        <Stat label="Missing required photos" value={mediaCount} warn />
      </div>

      <section className="card">
        <form method="get" role="search" className="flex flex-wrap items-end gap-3 p-4">
          {activeLab && <input type="hidden" name="lab" value={activeLab.id} />}
          <div className="min-w-[200px] flex-[2_1_220px]">
            <label htmlFor="q" className="label">
              Search
            </label>
            <input id="q" name="q" type="search" defaultValue={q} className="input" placeholder="Name, asset ID or serial" />
          </div>
          <div className="min-w-[160px] flex-[1_1_180px]">
            <label htmlFor="category" className="label">
              Category
            </label>
            <select id="category" name="category" defaultValue={category} className="input">
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[150px] flex-[1_1_160px]">
            <label htmlFor="status" className="label">
              Status
            </label>
            <select id="status" name="status" defaultValue={status} className="input">
              <option value="">Any status</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary">
              Apply
            </button>
            {filtered && (
              <Link href={labLink(activeLab?.id)} className="btn btn-quiet">
                Clear
              </Link>
            )}
          </div>
        </form>

        <p aria-live="polite" className="border-t border-line px-4 py-2.5 text-sm text-muted">
          {rows.length === 0
            ? "No equipment found."
            : `${rows.length} item${rows.length === 1 ? "" : "s"}${rows.length > SHOW_MAX ? `, showing the first ${SHOW_MAX}. Narrow the search to see the rest.` : ""}`}
        </p>

        {shown.length > 0 && (
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full min-w-[900px] border-collapse">
              <caption className="sr-only">Equipment in {activeLab ? activeLab.name : "your labs"}</caption>
              <thead className="bg-[#F7F9FB]">
                <tr>
                  <th scope="col" className="th">Equipment</th>
                  <th scope="col" className="th">Asset ID</th>
                  <th scope="col" className="th">Lab</th>
                  <th scope="col" className="th">Status</th>
                  <th scope="col" className="th">Last inspection</th>
                  <th scope="col" className="th">Notes</th>
                  <th scope="col" className="th">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((e) => {
                  const attention = attentionReason(e);
                  const media = mediaProblem(e);
                  const mine = editableIds.has(e.lab_id);
                  return (
                    <tr key={e.id} className="border-t border-line">
                      <td className="td font-semibold">
                        <Link href={`/equipment/${e.id}`} className="text-ink no-underline hover:underline">
                          {e.name}
                        </Link>
                      </td>
                      <td className="td font-mono text-[12.5px] text-muted">{e.asset_id}</td>
                      <td className="td text-muted">{e.lab_name}</td>
                      <td className="td">
                        <StatusBadge status={e.status} />
                      </td>
                      <td className="td text-muted">{formatDate(e.last_inspection)}</td>
                      <td className="td">
                        <div className="flex flex-col gap-1">
                          {attention && (
                            <span className="w-fit rounded-md bg-[#FDEBCB] px-2 py-0.5 text-[12.5px] text-[#7A4300]">
                              {attention}
                            </span>
                          )}
                          {media && (
                            <span className="w-fit rounded-md bg-[#EEF1F5] px-2 py-0.5 text-[12.5px] text-[#2A3647]">
                              {media}
                            </span>
                          )}
                          {!attention && !media && <span className="text-muted">None</span>}
                        </div>
                      </td>
                      <td className="td">
                        <div className="flex flex-wrap">
                          {mine ? (
                            <>
                              <Link href={`/staff/equipment/${e.id}/edit`} className="flex min-h-[44px] items-center px-2 font-semibold">
                                Edit
                              </Link>
                              <Link href={`/staff/equipment/${e.id}/inspect`} className="flex min-h-[44px] items-center px-2 font-semibold">
                                Inspect
                              </Link>
                              {canMaintain && (
                                <Link href={`/staff/maintenance/new?equipment=${e.id}`} className="flex min-h-[44px] items-center px-2 font-semibold">
                                  Maintenance
                                </Link>
                              )}
                            </>
                          ) : (
                            <Link href={`/equipment/${e.id}`} className="flex min-h-[44px] items-center px-2 font-semibold">
                              View
                            </Link>
                          )}
                          <Link href={`/staff/equipment/${e.id}/history`} className="flex min-h-[44px] items-center px-2 font-semibold">
                            History
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
