import type { Metadata } from "next";
import Link from "next/link";
import { reviewAccount } from "@/app/actions/admin";
import { Flash } from "@/components/Flash";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { first } from "@/lib/ids";
import { listLabs } from "@/lib/queries";
import { ROLE_LABEL, type Lab, type Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Accounts" };

type Params = Promise<Record<string, string | string[] | undefined>>;
type Tab = "pending" | "active" | "disabled";

const TABS: { key: Tab; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "active", label: "Active" },
  { key: "disabled", label: "Disabled" },
];

function tabOf(p: Profile): Tab {
  if (p.role === "pending") return "pending";
  if (p.role === "disabled") return "disabled";
  return "active";
}

function AccountCard({
  p,
  tab,
  labs,
  assigned,
  isMe,
}: {
  p: Profile;
  tab: Tab;
  labs: Lab[];
  assigned: Set<string>;
  isMe: boolean;
}) {
  const defaultRole = p.role === "pending" || p.role === "disabled" ? (p.requested_role ?? "technician") : p.role;
  const needsRole = tab !== "disabled";

  return (
    <li className="card p-4 sm:p-5">
      <form action={reviewAccount} className="flex flex-col gap-4">
        <input type="hidden" name="user_id" value={p.id} />
        <input type="hidden" name="tab" value={tab} />

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-base font-semibold">
              {p.full_name || "No name given yet"}
              {isMe && <span className="ml-2 text-[13px] font-normal text-muted">(you)</span>}
            </span>
            <span className="break-all font-mono text-[12.5px] text-muted">{p.email}</span>
          </div>
          <div className="flex flex-col items-end gap-0.5 text-[13px] text-muted">
            <span>Signed up {formatDate(p.created_at)}</span>
            {tab === "active" && <span>{ROLE_LABEL[p.role]}</span>}
          </div>
        </div>

        {tab === "pending" && (
          <p className="text-sm">
            {p.requested_role ? (
              <>
                Asked for: <span className="font-semibold">{ROLE_LABEL[p.requested_role]}</span>
                {p.requested_note ? <> · “{p.requested_note}”</> : null}
              </>
            ) : (
              <span className="text-muted">This person has not filled in the request form yet.</span>
            )}
          </p>
        )}

        {isMe ? (
          <p className="text-sm text-muted">You cannot change your own account.</p>
        ) : (
          <>
            {needsRole && (
              <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
                <div>
                  <label htmlFor={`role-${p.id}`} className="label">
                    Role
                  </label>
                  <select id={`role-${p.id}`} name="role" defaultValue={defaultRole} className="input">
                    <option value="technician">{ROLE_LABEL.technician}</option>
                    <option value="lecturer">{ROLE_LABEL.lecturer}</option>
                    <option value="admin">{ROLE_LABEL.admin}</option>
                  </select>
                </div>
                <fieldset className="m-0 min-w-0 border-0 p-0">
                  <legend className="label">Labs this TO / instructor may edit</legend>
                  <div className="grid gap-x-4 sm:grid-cols-2">
                    {labs.map((l) => (
                      <label key={l.id} className="flex min-h-[44px] items-center gap-2 text-sm">
                        <input type="checkbox" name="lab_ids" value={l.id} defaultChecked={assigned.has(l.id)} className="h-5 w-5" />
                        {l.name}
                      </label>
                    ))}
                  </div>
                  <span className="hint">Only used for the TO / Instructor role. Lecturers can view every lab.</span>
                </fieldset>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {tab === "pending" && (
                <>
                  <button type="submit" name="decision" value="approve" className="btn btn-primary">
                    Approve
                  </button>
                  <button type="submit" name="decision" value="reject" className="btn btn-quiet">
                    Reject
                  </button>
                </>
              )}
              {tab === "active" && (
                <>
                  <button type="submit" name="decision" value="save" className="btn btn-primary">
                    Save changes
                  </button>
                  <button type="submit" name="decision" value="disable" className="btn btn-danger">
                    Disable account
                  </button>
                </>
              )}
              {tab === "disabled" && (
                <button type="submit" name="decision" value="reactivate" className="btn btn-quiet">
                  Move back to pending
                </button>
              )}
            </div>
          </>
        )}
      </form>
    </li>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const { supabase, user } = await requireRole(["admin"], "/admin");

  const requested = first(sp.tab);
  const tab: Tab = requested === "active" || requested === "disabled" ? requested : "pending";

  const [labs, { data: profileRows }, { data: assignRows }] = await Promise.all([
    listLabs(supabase),
    supabase.from("profiles").select("*").order("created_at", { ascending: false }),
    supabase.from("lab_assignments").select("user_id, lab_id"),
  ]);
  const profiles = (profileRows ?? []) as Profile[];

  const assignments = new Map<string, Set<string>>();
  for (const a of (assignRows ?? []) as { user_id: string; lab_id: string }[]) {
    if (!assignments.has(a.user_id)) assignments.set(a.user_id, new Set());
    assignments.get(a.user_id)!.add(a.lab_id);
  }

  const counts = { pending: 0, active: 0, disabled: 0 };
  for (const p of profiles) counts[tabOf(p)]++;
  const list = profiles.filter((p) => tabOf(p) === tab);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-semibold leading-tight">Accounts</h1>
        <p className="text-sm text-muted">
          A new account has no role until you approve it. Until then it sees the same public pages as students.
        </p>
      </div>

      <Flash done={first(sp.done)} error={first(sp.error)} />

      <nav aria-label="Account status" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin?tab=${t.key}`}
            aria-current={tab === t.key ? "page" : undefined}
            className={`btn ${tab === t.key ? "border-[1.5px] border-accent bg-accent-soft text-ink" : "btn-quiet"}`}
          >
            {t.label} <span className="font-mono">{counts[t.key]}</span>
          </Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <p className="card px-4 py-6 text-sm text-muted">
          {tab === "pending" ? "No accounts are waiting for approval." : "No accounts here."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((p) => (
            <AccountCard
              key={p.id}
              p={p}
              tab={tab}
              labs={labs}
              assigned={assignments.get(p.id) ?? new Set()}
              isMe={p.id === user.id}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
