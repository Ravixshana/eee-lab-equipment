import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/components/PrintButton";
import { QrSvg } from "@/components/QrSvg";
import { requireStaff } from "@/lib/auth";
import { first, isUuid } from "@/lib/ids";
import { listLabs, listOverview } from "@/lib/queries";

export const metadata: Metadata = { title: "Print QR labels" };

type Params = Promise<Record<string, string | string[] | undefined>>;
const MAX_LABELS = 120;

/** ?ids=a,b or ?ids=a&ids=b, both accepted. */
function readIds(value: string | string[] | undefined): string[] {
  const raw = (Array.isArray(value) ? value : [value ?? ""]).flatMap((v) => v.split(","));
  return [...new Set(raw.map((s) => s.trim().toLowerCase()).filter((s) => isUuid(s)))].slice(0, MAX_LABELS);
}

export default async function LabelsPage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const { supabase } = await requireStaff("/staff/labels");

  const [all, labs] = await Promise.all([listOverview(supabase), listLabs(supabase)]);
  const ids = readIds(sp.ids);

  // Step 2: the sheet of labels, ready to print.
  if (ids.length > 0) {
    const wanted = new Set(ids);
    const items = all.filter((e) => wanted.has(e.id));

    return (
      <div className="flex flex-col gap-5">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-[28px] font-semibold leading-tight">QR labels</h1>
            <p className="text-sm text-muted">
              {items.length} label{items.length === 1 ? "" : "s"}. Print at 100% scale (no &quot;fit to page&quot;) so
              the codes keep their size, then scan one in the lab before sticking them on.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/staff/labels" className="btn btn-quiet">
              Choose others
            </Link>
            <PrintButton>Print labels</PrintButton>
          </div>
        </div>

        <style>{`@page { margin: 10mm; }`}</style>
        <ul className="flex flex-wrap gap-[3mm]">
          {items.map((e) => (
            <li
              key={e.id}
              className="flex h-[32mm] w-[64mm] break-inside-avoid items-center gap-[3mm] overflow-hidden border border-dashed border-[#999] bg-white p-[2.5mm]"
            >
              <div className="flex-none">
                <QrSvg id={e.id} size={96} label={`QR code for ${e.asset_id}`} />
              </div>
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="break-all font-mono text-[10.5pt] font-bold leading-tight text-black">{e.asset_id}</span>
                <span className="line-clamp-2 text-[8.5pt] leading-tight text-black">{e.name}</span>
                <span className="text-[8pt] leading-tight text-[#333]">{e.lab_name}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // Step 1: choose which items to print.
  const labParam = first(sp.lab);
  const list = labParam ? all.filter((e) => e.lab_id === labParam) : all;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-semibold leading-tight">Print QR labels</h1>
        <p className="text-sm text-muted">
          Each label shows the QR code with the asset ID printed beside it, so the item can still be found if the code is
          damaged. The code uses the item&apos;s permanent ID, so it keeps working after a rename or a move.
        </p>
      </div>

      <form method="get" className="card flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[200px] flex-1">
          <label htmlFor="lab" className="label">
            Show items from
          </label>
          <select id="lab" name="lab" defaultValue={labParam} className="input">
            <option value="">All labs</option>
            {labs.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-quiet">
          Show
        </button>
      </form>

      {list.length === 0 ? (
        <p className="text-sm text-muted">No equipment in this lab yet.</p>
      ) : (
        <form method="get" className="card flex flex-col">
          <fieldset className="m-0 border-0 p-0">
            <legend className="px-4 py-3 text-base font-semibold">Select items ({list.length})</legend>
            <ul className="max-h-[480px] overflow-y-auto border-t border-line">
              {list.map((e) => (
                <li key={e.id} className="border-b border-line last:border-b-0">
                  <label className="flex min-h-[52px] cursor-pointer items-center gap-3 px-4 py-2">
                    <input type="checkbox" name="ids" value={e.id} className="h-5 w-5 flex-none" />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm font-semibold">{e.name}</span>
                      <span className="font-mono text-[12.5px] text-muted">
                        {e.asset_id} · {e.lab_name}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4">
            <span className="text-[13px] text-muted">Up to {MAX_LABELS} labels at a time.</span>
            <button type="submit" className="btn btn-primary">
              Make labels
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
