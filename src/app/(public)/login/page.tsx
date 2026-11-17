import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuth, homeFor } from "@/lib/auth";
import { first, safeNext } from "@/lib/ids";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Staff sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const next = safeNext(first(sp.next)) ?? "";

  const { user, profile } = await getAuth();
  if (user) redirect(next || homeFor(profile?.role));

  const lecturer = first(sp.as) === "lecturer";

  return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <Link href="/" className="flex min-h-[44px] w-fit items-center gap-1 text-[15px] font-semibold">
        <span aria-hidden="true">←</span> Back to first page
      </Link>
      
      <div>
        <h1 className="text-2xl font-semibold">Staff sign in</h1>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">
          For {lecturer ? "lecturers" : "technical officers, instructors and lecturers"}. Students do not need to sign
          in.
        </p>
      </div>

      <LoginForm next={next} linkError={first(sp.error) === "link"} />

      <div className="card bg-accent-soft px-4 py-3 text-[13.5px] leading-relaxed">
        <strong className="block text-sm">First time signing in?</strong>
        After you sign in you tell us your name and the access you need. A department admin approves it before you can
        edit anything. Until then you see the same pages as students.
      </div>

      <p className="text-sm text-muted">
        Looking up equipment as a student? <Link href="/catalogue">Browse the catalogue, no login</Link>.
      </p>
    </div>
  );
}
