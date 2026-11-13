"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/types";

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name.").max(120),
  requested_role: z.enum(["technician", "lecturer"], { message: "Choose the access you need." }),
  note: z.string().trim().max(300).optional(),
});

/** A new user says who they are and which access they need. An admin approves it. */
export async function requestAccess(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse({
    full_name: formData.get("full_name"),
    requested_role: formData.get("requested_role"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_my_profile", {
    p_full_name: parsed.data.full_name,
    p_requested_role: parsed.data.requested_role,
    p_note: parsed.data.note ?? "",
  });
  if (error) return { error: "We could not save your request. Please sign in again and retry." };

  revalidatePath("/account");
  return { ok: "Request sent. An admin will review it and you will see your access here once it is approved." };
}
