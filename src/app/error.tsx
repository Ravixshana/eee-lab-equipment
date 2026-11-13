"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const setupProblem = error.message.startsWith("Missing Supabase settings");
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-4 px-4 py-12">
      <h1 className="text-2xl font-semibold">{setupProblem ? "The app is not set up yet" : "Something went wrong"}</h1>
      <p className="text-muted">
        {setupProblem
          ? error.message
          : "The page could not be loaded. Please try again. If it keeps happening, tell the department administrator."}
      </p>
      {error.digest && !setupProblem && <p className="font-mono text-xs text-muted">Reference: {error.digest}</p>}
      <div>
        <button type="button" onClick={reset} className="btn btn-primary">
          Try again
        </button>
      </div>
    </main>
  );
}
