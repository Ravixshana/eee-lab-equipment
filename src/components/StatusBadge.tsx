import { STATUS_LABEL, STATUS_STYLE, type Status } from "@/lib/types";

/** Status is always shown as text, never by colour alone. */
export function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${STATUS_STYLE[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
