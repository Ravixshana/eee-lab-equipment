import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { first } from "@/lib/ids";
import { listCategories, listLabs, PAGE_SIZE, searchPublic } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { STATUSES, STATUS_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Equipment catalogue" };

type Params = Promise<Record<string, string | string[] | undefined>>;

export default async function CataloguePage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const q = first(sp.q);
  const category = first(sp.category);
  const lab = first(sp.lab);
  const status = first(sp.status);
  const page = Math.max(1, parseInt(first(sp.page) || "1", 10) || 1);

  const supabase = await createClient();
  const [{ rows, total }, labs, categories] = await Promise.all([
    searchPublic(supabase, { q, category, lab, status, page }),
    listLabs(supabase),
    listCategories(supabase),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (lab) params.set("lab", lab);
    if (status) params.set("status", status);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/catalogue${s ? `?${s}` : ""}`;
  };
  const filtered = !!(q || category || lab || status);

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">Equipment catalogue</h1>

      <form method="get" role="search" className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-4">
          <label htmlFor="q" className="label">
            Search by name or asset ID
          </label>
          <input id="q" name="q" type="search" defaultValue={q} className="input" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="category" className="label">
            Category
          </label>
          <select id="category" name="category" defaultValue={category} className="input">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="lab" className="label">
            Lab
          </label>
          <select id="lab" name="lab" defaultValue={lab} className="input">
            <option value="">All labs</option>
            {labs.map((l) => (
              <option key={l.id} value={l.name}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <div>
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
        <div className="flex items-end gap-2">
          <button type="submit" className="btn btn-primary flex-1">
            Apply
          </button>
          {filtered && (
            <Link href="/catalogue" className="btn btn-quiet">
              Clear
            </Link>
          )}
        </div>
      </form>

      <p aria-live="polite" className="text-sm text-muted">
        {total === 0 ? "No equipment found." : `${total} item${total === 1 ? "" : "s"}${filtered ? " match your search" : ""}.`}
      </p>

      <ul className="flex flex-col gap-3">
        {rows.map((e) => (
          <li key={e.id}>
            <Link
              href={`/equipment/${e.id}`}
              className="card flex items-center gap-3 px-4 py-3 text-ink no-underline hover:border-accent hover:text-ink"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-semibold">{e.name}</span>
                <span className="font-mono text-[12.5px] text-muted">{e.asset_id}</span>
                <span className="text-[13px] text-muted">{e.lab_name}</span>
              </span>
              <StatusBadge status={e.status} />
            </Link>
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={link(page - 1)} className="btn btn-quiet">
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={link(page + 1)} className="btn btn-quiet">
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
