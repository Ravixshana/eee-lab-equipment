/** Heading for a technician's own labs: the lab name, or the names joined when there are several. */
export function labsTitle(labs: { name: string }[], fallback = "My labs"): string {
  if (labs.length === 0) return fallback;
  return labs.map((l) => l.name).join(" · ");
}