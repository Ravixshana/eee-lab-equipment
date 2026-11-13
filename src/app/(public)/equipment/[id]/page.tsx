import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Gallery, type GalleryItem } from "@/components/Gallery";
import { QrSvg } from "@/components/QrSvg";
import { StatusBadge } from "@/components/StatusBadge";
import { getAuth, isStaff } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getPublicEquipment, listPublicMedia, publicMediaUrl } from "@/lib/queries";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { supabase } = await getAuth();
  const item = await getPublicEquipment(supabase, id);
  return { title: item ? `${item.name} (${item.asset_id})` : "Equipment not found" };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 last:border-b-0">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="text-right text-sm">{children}</dd>
    </div>
  );
}

export default async function EquipmentPage({ params }: Props) {
  const { id } = await params;
  const { supabase, profile } = await getAuth();

  const item = await getPublicEquipment(supabase, id);
  if (!item) notFound();

  const media = await listPublicMedia(supabase, item.id);
  // Photos first (serial-number photo after the main one), videos last.
  const order = { photo: 0, serial_photo: 1, video: 2 } as const;
  const gallery: GalleryItem[] = [...media]
    .sort((a, b) => order[a.kind] - order[b.kind])
    .map((m) => ({ url: publicMediaUrl(supabase, m.storage_path), kind: m.kind, caption: m.caption }));

  const category = item.custom_category ? `${item.category_name}: ${item.custom_category}` : item.category_name;

  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-5">
      <Link href="/catalogue" className="no-print flex min-h-[44px] items-center text-sm">
        ← Back to catalogue
      </Link>

      <Gallery items={gallery} alt={item.name} />

      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold leading-tight">{item.name}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={item.status} />
          <span className="text-sm text-muted">{item.lab_name}</span>
        </div>
      </header>

      {item.public_note && (
        <section aria-label="Status note" className="card px-4 py-3">
          <h2 className="text-[13px] font-semibold">Status note</h2>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted">{item.public_note}</p>
        </section>
      )}

      <dl className="card">
        <Row label="Category">{category}</Row>
        <Row label="Asset ID">
          <span className="font-mono text-[13.5px]">{item.asset_id}</span>
        </Row>
        <Row label="Serial number">
          <span className="font-mono text-[13.5px]">{item.serial_number || "Not recorded"}</span>
        </Row>
        {(item.manufacturer || item.model) && (
          <Row label="Manufacturer · model">{[item.manufacturer, item.model].filter(Boolean).join(" · ")}</Row>
        )}
        <Row label="Location">{[item.lab_name, item.location_detail].filter(Boolean).join(" · ")}</Row>
        <Row label="Last inspection">{formatDate(item.last_inspection)}</Row>
      </dl>

      {item.usage_video_url && (
        <a
          href={item.usage_video_url}
          target="_blank"
          rel="noopener noreferrer"
          className="card flex min-h-[64px] items-center gap-3.5 px-4 py-2.5 text-ink no-underline hover:border-accent hover:text-ink"
        >
          <span aria-hidden="true" className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-nav text-white">
            ▶
          </span>
          <span className="flex flex-col">
            <span className="text-[15px] font-semibold">How to use this instrument</span>
            <span className="text-[13px] text-muted">Opens the usage video or instructions in a new tab</span>
          </span>
        </a>
      )}

      <section className="card flex items-center gap-4 p-4" aria-label="QR code">
        <div className="flex-none rounded border border-line">
          <QrSvg id={item.id} size={96} />
        </div>
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold">This item&apos;s QR code</h2>
          <p className="text-[13px] leading-snug text-muted">
            Scanning it opens this page. The printed label also shows the asset ID beside the code.
          </p>
        </div>
      </section>

      <Link
        href={`/report?asset=${encodeURIComponent(item.asset_id)}`}
        className="btn btn-secondary no-print"
      >
        Report a problem with this item or label
      </Link>

      {isStaff(profile?.role) && (
        <section aria-label="Staff tools" className="no-print card flex flex-wrap items-center gap-2 border-accent bg-accent-soft p-4">
          <span className="mr-2 text-sm font-semibold">Staff</span>
          <Link href={`/staff/equipment/${item.id}/edit`} className="btn btn-quiet">
            Edit
          </Link>
          <Link href={`/staff/equipment/${item.id}/inspect`} className="btn btn-quiet">
            Record inspection
          </Link>
          <Link href={`/staff/equipment/${item.id}/history`} className="btn btn-quiet">
            History
          </Link>
          <Link href={`/staff/labels?ids=${item.id}`} className="btn btn-quiet">
            Print label
          </Link>
        </section>
      )}
    </article>
  );
}
