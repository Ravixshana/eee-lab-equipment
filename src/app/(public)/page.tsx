import Link from "next/link";
import { getAuth, homeFor, isStaff } from "@/lib/auth";

const ICONS = {
  student: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6" />,
  staff: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.6-.6-.6-2.6z" />,
  lecturer: <path d="M4 20h16M7 20v-7M12 20V5M17 20v-10" />,
};

function RoleCard({ href, title, text, icon, primary }: {
  href: string; title: string; text: string; icon: keyof typeof ICONS; primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`card flex min-h-[72px] items-center gap-3.5 px-4 py-3.5 text-ink no-underline shadow-sm hover:border-accent hover:text-ink hover:shadow-md ${
        primary ? "border-[1.5px] border-accent" : ""
      }`}
    >
      <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-accent-soft" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#233C98" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {ICONS[icon]}
        </svg>
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-base font-semibold">{title}</span>
        <span className="text-[13.5px] text-muted">{text}</span>
      </span>
    </Link>
  );
}

export default async function HomePage() {
  const { supabase, profile } = await getAuth();

  const [total, available, labs] = await Promise.all([
    supabase.from("public_equipment").select("id", { count: "exact", head: true }),
    supabase.from("public_equipment").select("id", { count: "exact", head: true }).eq("status", "available"),
    supabase.from("labs").select("id", { count: "exact", head: true }),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <section className="on-dark relative overflow-hidden rounded-2xl bg-nav px-6 py-8 text-white sm:px-10 sm:py-12">
        <img src="/logo-emblem.png" alt="" width={260} height={260} aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 opacity-15 sm:h-72 sm:w-72" />
        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gold" aria-hidden="true" />
        <div className="relative flex flex-col gap-2">
          <p className="text-[12px] font-semibold tracking-[0.12em] text-nav-dim">LABORATORY EQUIPMENT · EEE DEPARTMENT</p>
          <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">Find lab equipment</h1>
          <p className="max-w-xl text-[16px] leading-relaxed text-nav-text">
            Look up an instrument, check whether it is available and see how to use it. No login needed.
          </p>
        </div>
      </section>

      <form action="/catalogue" method="get" role="search" className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="q" className="label">
            Search by name or asset ID
          </label>
          <input
            id="q"
            name="q"
            type="search"
            className="input"
            placeholder="e.g. oscilloscope or EEE-ELX-DSO-001"
            autoComplete="off"
          />
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary flex-1 sm:flex-none">
            Search
          </button>
          <Link href="/scan" className="btn btn-secondary flex-1 sm:flex-none">
            Scan QR
          </Link>
        </div>
      </form>

      <section aria-labelledby="continue-as" className="flex flex-col gap-3">
        <h2 id="continue-as" className="text-[15px] font-semibold">
          Continue as
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <RoleCard href="/catalogue" title="Student or visitor" text="Browse the catalogue. No login needed." icon="student" primary />
          {isStaff(profile?.role) ? (
            <RoleCard
              href={homeFor(profile?.role)}
              title="Open my workspace"
              text="You are signed in as staff."
              icon="staff"
            />
          ) : (
            <RoleCard href="/login?as=staff" title="TO or instructor" text="Sign in with your university email." icon="staff" />
          )}
          {!isStaff(profile?.role) && (
            <RoleCard href="/login?as=lecturer" title="Lecturer" text="Sign in with your university email." icon="lecturer" />
          )}
        </div>
      </section>

      <section aria-label="Totals" className="grid grid-cols-3 gap-3">
        <div className="card px-4 py-3">
          <div className="text-xs text-muted">Equipment</div>
          <div className="font-mono text-xl font-medium">{total.count ?? 0}</div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-xs text-muted">Labs</div>
          <div className="font-mono text-xl font-medium">{labs.count ?? 0}</div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-xs text-muted">Available now</div>
          <div className="font-mono text-xl font-medium">{available.count ?? 0}</div>
        </div>
      </section>
    </div>
  );
}
