export function Alert({
  kind,
  children,
}: {
  kind: "error" | "ok" | "info";
  children: React.ReactNode;
}) {
  const style =
    kind === "error"
      ? "border-[#8A1C1C] bg-[#FBE0E0] text-[#5E1212]"
      : kind === "ok"
        ? "border-[#0B5A3A] bg-[#DDF2E7] text-[#0A4A30]"
        : "border-accent bg-accent-soft text-ink";
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm leading-relaxed ${style}`}>
      {children}
    </div>
  );
}
