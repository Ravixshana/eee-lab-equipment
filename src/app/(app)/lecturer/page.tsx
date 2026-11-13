import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { requireStaff } from "@/lib/auth";
import { applyFilter, filterQuery, readFilter } from "@/lib/filters";
import { formatDate } from "@/lib/format";
import { first } from "@/lib/ids";
import { attentionReason, listCategories, listLabs, listOverview } from "@/lib/queries";
import { STATUSES, STATUS_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Department overview" };

type Params = Promise<Record<string, string | string[] | undefined>>;
const PAGE = 50;

export default async function LecturerPage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const { supabase, profile } = await requireStaff("/lecturer");

  const [labs, categories, all] = await Promise.all([listLabs(supabase), listCategories(supabase), listOverview(supabase)]);

  const filter = readFilter((k) => first(sp[k]));
  const page = Math.max(1, parseInt(first(sp.page) || "1", 10) || 1);
  const rows = applyFilter(all, filter);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * PAGE, current * PAGE);
  const filtered = !!(filter.q || filter.lab || filter.category || filter.status || filter.attention);

  // Per-lab counts always cover the whole department, so the cards stay a stable overview.
  const perLab = labs.map((l) => {
    const items = all.filter((e) => e.lab_id === l.id);
    return { lab: l, total: items.length, attention: items.filter((e) => attentionReason(e) !== null).length };
  });
  const attentionTotal = all.filter((e) => attentionReason(e) !== null).length;

  const pageLink = (p: number) => `/lecturer${filterQuery(filter, { page: p > 1 ? String(p) : "" })}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-semibold leading-tight">Department overview</h1>
          <p className="text-sm text-muted">
            All {labs.length} labs. Records are read only here; technical officers edit the records of their own labs.
          </p>
        </div>
        <a href={`/export/equipment${filterQuery(filter)}`} className="btn btn-secondary" download>
          Download CSV (opens in Excel)
        </a>
      </div>

      <section aria-label="Labs" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {perLab.map(({ lab, total, attention }) => (
          <Link
            key={lab.id}
            href={`/lecturer${filterQuery({ lab: lab.id })}`}
            aria-current={filter.lab === lab.id ? "page" : undefined}
            className={`card flex min-h-[44px] flex-col gap-2.5 px-[18px] py-4 text-ink no-underline hover:border-accent hover:text-ink ${
              filter.lab === lab.id ? "border-[1.5px] border-accent bg-accent-soft" : ""
            }`}
          >
            <span className="text-base font-semibold">{lab.name}</span>
            <span className="flex justify-between gap-3 text-[13px] text-muted">
              <span>
                <span className="font-mono text-[15px] text-ink">{total}</span> items
              </span>
              <span>
                <span className={`font-mono text-[15px] ${attention > 0 ? "font-semibold text-[#7A4300]" : "text-ink"}`}>
                  {attention}
                </span>{" "}
                need attention
              </span>
            </span>
          </Link>
        ))}
      </section>

      <section className="card">
        <form method="get" role="search" className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-[220px] flex-[2_1_240px]">
            <label htmlFor="q" className="label">
              Search all labs
            </label>
            <input id="q" name="q" type="search" defaultValue={filter.q} className="input" placeholder="Name, asset ID or serial" />
          </div>
          <div className="min-w-[160px] flex-[1_1_170px]">
            <label htmlFor="lab" className="label">
              Lab
            </label>
            <select id="lab" name="lab" defaultValue={filter.lab} className="input">
              <option value="">All labs</option>
              {labs.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[160px] flex-[1_1_170px]">
            <label htmlFor="category" className="label">
              Category
            </label>
            <select id="category" name="category" defaultValue={filter.category} className="input">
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
            <select id="status" name="status" defaultValue={filter.status} className="input">
              <option value="">Any status</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-sm">
            <input type="checkbox" name="attention" value="1" defaultChecked={filter.attention} className="h-5 w-5" />
            Needs attention only ({attentionTotal})
          </label>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary">
              Apply
            </button>
            {filtered && (
              <Link href="/lecturer" className="btn btn-quiet">
                Clear
              </Link>
            )}
          </div>
        </form>

        <p aria-live="polite" className="border-t border-line px-4 py-2.5 text-sm text-muted">
          {rows.length === 0 ? "No equipment found." : `${rows.length} item${rows.length === 1 ? "" : "s"}${filtered ? " match" : ""}.`}
        </p>

        {shown.length > 0 && (
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full min-w-[900px] border-collapse">
              <caption className="sr-only">Equipment across all labs</caption>
              <thead className="bg-[#F7F9FB]">
                <tr>
                  <th scope="col" className="th">Equipment</th>
                  <th scope="col" className="th">Asset ID</th>
                  <th scope="col" className="th">Lab</th>
                  <th scope="col" className="th">Status</th>
                  <th scope="col" className="th">Last inspection</th>
                  <th scope="col" className="th">Attention</th>
                  <th scope="col" className="th">History</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((e) => {
                  const reason = attentionReason(e);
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
                        {reason ? (
                          <span className="rounded-md bg-[#FDEBCB] px-2 py-0.5 text-[12.5px] text-[#7A4300]">{reason}</span>
                        ) : (
                          <span className="text-muted">None</span>
                        )}
                      </td>
                      <td className="td">
                        <Link href={`/staff/equipment/${e.id}/history`} className="flex min-h-[44px] items-center font-semibold">
                          History
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-line p-4">
            {current > 1 ? (
              <Link href={pageLink(current - 1)} className="btn btn-quiet">
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="text-sm text-muted">
              Page {current} of {pages}
            </span>
            {current < pages ? (
              <Link href={pageLink(current + 1)} className="btn btn-quiet">
                Next
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </section>

      {profile.role === "lecturer" && (
        <p className="text-[13px] text-muted">
          If the department allows lecturers to edit, an Edit option appears on the staff pages. Ask an admin to change
          this in Settings.
        </p>
      )}
    </div>
  );
}
