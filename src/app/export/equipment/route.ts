import { NextResponse, type NextRequest } from "next/server";
import { getAuth, isStaff } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { applyFilter, readFilter } from "@/lib/filters";
import { todayInColombo } from "@/lib/format";
import { attentionReason, listOverview } from "@/lib/queries";
import { RESULT_LABEL, STATUS_LABEL } from "@/lib/types";

// Needs the signed-in user's cookies, so it is never cached or prerendered.
export const dynamic = "force-dynamic";

/** CSV of the equipment list, with the same filters as the lecturer overview. */
export async function GET(request: NextRequest) {
  const { supabase, user, profile } = await getAuth();
  if (!user) return new NextResponse("Please sign in first.", { status: 401 });
  if (!profile || !isStaff(profile.role)) return new NextResponse("Not allowed.", { status: 403 });

  const params = request.nextUrl.searchParams;
  const filter = readFilter((k) => params.get(k) ?? "");
  const rows = applyFilter(await listOverview(supabase), filter);

  const csv = toCsv(
    [
      "Asset ID",
      "Name",
      "Category",
      "Other category",
      "Serial number",
      "Manufacturer",
      "Model",
      "Lab",
      "Place in lab",
      "Status",
      "Last inspection",
      "Last result",
      "Needs attention",
      "Photos and videos",
      "Public note",
    ],
    rows.map((e) => [
      e.asset_id,
      e.name,
      e.category_name,
      e.custom_category,
      e.serial_number,
      e.manufacturer,
      e.model,
      e.lab_name,
      e.location_detail,
      STATUS_LABEL[e.status],
      e.last_inspection,
      e.last_result ? RESULT_LABEL[e.last_result] : "",
      attentionReason(e) ?? "",
      e.media_count,
      e.public_note,
    ])
  );

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="eee-equipment-${todayInColombo()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
