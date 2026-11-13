export const REPORT_TYPES = [
  "QR label missing, damaged or unreadable",
  "Equipment damaged or not working",
  "Equipment missing from the lab",
  "Information on the page is wrong",
  "Something else",
] as const;

export type ReportType = (typeof REPORT_TYPES)[number];
