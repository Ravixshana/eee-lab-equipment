import type { Metadata } from "next";
import { first } from "@/lib/ids";
import { ReportForm } from "./ReportForm";

export const metadata: Metadata = { title: "Report a problem" };

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Report a problem</h1>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">
          Tell the lab staff about a missing, damaged or unreadable QR label, or equipment that is wrong or not working.
          No login needed.
        </p>
      </div>
      <ReportForm asset={first(sp.asset).slice(0, 60)} />
    </div>
  );
}
