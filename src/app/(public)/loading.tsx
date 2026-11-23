// Shown at once when a link is clicked, while the next page loads.
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">Loading…</span>
      <div className="h-8 w-48 animate-pulse rounded-lg bg-accent-soft" />
      <div className="h-4 w-72 max-w-full animate-pulse rounded bg-accent-soft" />
      <div className="mt-2 h-40 animate-pulse rounded-xl bg-accent-soft" />
      <div className="h-24 animate-pulse rounded-xl bg-accent-soft" />
    </div>
  );
}