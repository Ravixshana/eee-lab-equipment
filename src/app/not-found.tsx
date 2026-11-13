import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-4 py-12">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted">
        We could not find that page or equipment item. If you scanned a QR label, it may be damaged or out of date.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/catalogue" className="btn btn-primary">
          Browse the catalogue
        </Link>
        <Link href="/report" className="btn btn-secondary">
          Report a problem
        </Link>
      </div>
    </main>
  );
}
