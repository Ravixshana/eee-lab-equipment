import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert } from "@/components/Alert";
import { getAuth, homeFor, isStaff } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/types";
import { AccountForm } from "./AccountForm";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const { user, profile } = await getAuth();
  if (!user) redirect("/login?next=/account");
  if (isStaff(profile?.role)) redirect(homeFor(profile?.role));

  const disabled = profile?.role === "disabled";
  const sent = !!profile?.requested_role;

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">My account</h1>
        <p className="mt-1 break-all text-sm text-muted">Signed in as {user.email}</p>
      </div>

      {disabled ? (
        <Alert kind="error">
          Your staff access is switched off. Please contact the department administrator if you think this is a mistake.
        </Alert>
      ) : (
        <>
          <Alert kind="info">
            <strong>Status: {ROLE_LABEL[profile?.role ?? "pending"]}.</strong>{" "}
            {sent
              ? `Your request for ${ROLE_LABEL[profile!.requested_role!]} access was sent. Come back after an admin approves it.`
              : "Tell us who you are and the access you need. A department admin will review it."}
          </Alert>
          <AccountForm
            fullName={profile?.full_name ?? ""}
            requestedRole={profile?.requested_role ?? ""}
            note={profile?.requested_note ?? ""}
          />
        </>
      )}

      <p className="text-sm text-muted">
        In the meantime you can <Link href="/catalogue">browse the catalogue</Link> like any student.
      </p>
    </div>
  );
}
