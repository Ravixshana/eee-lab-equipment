import { Alert } from "@/components/Alert";

const DONE: Record<string, string> = {
  deleted: "The item was deleted.",
  saved: "Saved.",
};
const FAILED: Record<string, string> = {
  delete: "The item could not be deleted.",
};

const clip = (s: string) => (s.length > 200 ? `${s.slice(0, 200)}…` : s);

/** Success / error banner driven by ?done= and ?error= after a form action redirects. */
export function Flash({ done, error }: { done?: string; error?: string }) {
  if (!done && !error) return null;
  return (
    <div className="flex flex-col gap-2">
      {done && <Alert kind="ok">{clip(DONE[done] ?? done)}</Alert>}
      {error && <Alert kind="error">{clip(FAILED[error] ?? error)}</Alert>}
    </div>
  );
}
