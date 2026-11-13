/** Turns a database error into a sentence a lab technician can act on. */
export function friendlyDbError(error: { code?: string; message: string }): string {
  const m = error.message ?? "";
  if (error.code === "23505") {
    if (m.includes("equipment_asset_id_unique")) return "That asset ID is already used by another item.";
    if (m.includes("equipment_serial_per_category")) {
      return "Another item in this category already has that serial number.";
    }
    return "That value is already in use.";
  }
  if (error.code === "42501" || /row-level security|permission denied/i.test(m)) {
    return "You are not allowed to do that. Check that you are assigned to this lab.";
  }
  if (error.code === "23514") {
    return "One of the values is not allowed. Check the formats and lengths.";
  }
  if (error.code === "23503") return "That item no longer exists.";
  return "The change could not be saved. Please try again.";
}
