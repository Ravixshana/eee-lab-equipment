import { SiteHeader } from "@/components/SiteHeader";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-8">{children}</main>
      <footer className="no-print mx-auto max-w-5xl px-4 pb-10 pt-2 text-[13px] text-muted">
        Department of Electrical and Electronic Engineering, University of Jaffna. Missing or unreadable QR label?{" "}
        <a href="/report">Report it</a>.
      </footer>
    </>
  );
}
