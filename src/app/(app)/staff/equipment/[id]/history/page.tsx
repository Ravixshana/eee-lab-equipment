import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Flash } from "@/components/Flash";
import { StatusBadge } from "@/components/StatusBadge";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/format";
import { describeChange, diffFields } from "@/lib/history";
import { first } from "@/lib/ids";
import { equipmentHistory, getOverview, staffNames } from "@/lib/queries";
import { RESULT_LABEL, STATUS_LABEL, type Inspection } from "@/lib/types";

export const metadata: Metadata = { title: "Equipment history" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function HistoryPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireStaff(`/staff/equipment/${id}/history`);

  const item = await getOverview(supabase, id);
  if (!item) notFound();

  const [changes, names, { data }] = await Promise.all([
    equipmentHistory(supabase, item.id),
    staffNames(supabase),
    supabase
      .from("inspections")
      .select("*")
      .eq("equipment_id", item.id)
      .order("inspected_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  const inspections = (data ?? []) as Inspection[];

  // Evidence files are private, so each link is a short-lived signed address.
  const evidence = new Map<string, string>();
  await Promise.all(
    inspections
      .filter((i) => i.evidence_path)
      .map(async (i) => {
        const { data: signed } = await supabase.storage
          .from("inspection-evidence")
          .createSignedUrl(i.evidence_path as string, 600);
        if (signed?.signedUrl) evidence.set(i.id, signed.signedUrl);
      })
  );

  const who = (uid: string | null) => (uid ? (names[uid] ?? "A staff member") : "System");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
          <Link href={`/staff?lab=${item.lab_id}`}>{item.lab_name}</Link> / {item.asset_id}
        </nav>
        <h1 className="text-[28px] font-semibold leading-tight">History: {item.name}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={item.status} />
          <span className="font-mono text-[13px] text-muted">{item.asset_id}</span>
          <span className="text-sm text-muted">{item.lab_name}</span>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href={`/staff/equipment/${item.id}/inspect`} className="btn btn-secondary">
            Record inspection
          </Link>
          <Link href={`/equipment/${item.id}`} className="btn btn-quiet">
            View public page
          </Link>
        </div>
      </div>

      {first(sp.saved) === "1" && <Flash done="Inspection saved." />}

      <section aria-labelledby="insp-heading" className="card">
        <h2 id="insp-heading" className="px-4 py-3 text-base font-semibold">
          Inspections ({inspections.length})
        </h2>
        {inspections.length === 0 ? (
          <p className="border-t border-line px-4 py-4 text-sm text-muted">No inspection has been recorded yet.</p>
        ) : (
          <ul>
            {inspections.map((i) => (
              <li key={i.id} className="flex flex-col gap-1 border-t border-line px-4 py-3 text-sm">
                <span className="font-semibold">
                  {formatDate(i.inspected_on)} · {RESULT_LABEL[i.result]}
                  {i.status_after && (
                    <span className="font-normal text-muted"> · status set to {STATUS_LABEL[i.status_after]}</span>
                  )}
                </span>
                <span className="text-[13px] text-muted">Tested by {names[i.inspected_by] ?? "a staff member"}</span>
                {i.notes && <span className="whitespace-pre-line">{i.notes}</span>}
                {evidence.get(i.id) && (
                  <a href={evidence.get(i.id)} target="_blank" rel="noopener noreferrer" className="w-fit font-semibold">
                    Open attachment
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="changes-heading" className="card">
        <h2 id="changes-heading" className="px-4 py-3 text-base font-semibold">
          Change log
        </h2>
        {changes.length === 0 ? (
          <p className="border-t border-line px-4 py-4 text-sm text-muted">No changes recorded.</p>
        ) : (
          <ol>
            {changes.map((c) => {
              const diffs = diffFields(c);
              return (
                <li key={c.id} className="flex flex-col gap-1 border-t border-line px-4 py-3 text-sm">
                  <span className="font-semibold">{describeChange(c)}</span>
                  <span className="text-[13px] text-muted">
                    {who(c.changed_by)} · {formatDateTime(c.changed_at)}
                  </span>
                  {diffs.length > 0 && (
                    <ul className="mt-1 flex flex-col gap-0.5 text-[13.5px]">
                      {diffs.map((d) => (
                        <li key={d.field}>
                          <span className="font-semibold">{d.field}:</span>{" "}
                          <span className="text-muted line-through">{d.from}</span> → {d.to}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
