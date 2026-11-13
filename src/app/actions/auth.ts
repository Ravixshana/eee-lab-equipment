"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { siteUrl } from "@/lib/env";
import { homeFor } from "@/lib/auth";
import { safeNext } from "@/lib/ids";
import { createClient } from "@/lib/supabase/server";

export interface LoginState {
  step: "email" | "code";
  email?: string;
  error?: string;
  message?: string;
}

/**
 * Passwordless sign-in in two steps, both handled here:
 *   send   - checks the email domain, then emails a link and a 6-digit code
 *   verify - signs in with the code (works even if the link opens in another browser)
 *   back   - returns to the email step
 */
export async function loginStep(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const intent = String(formData.get("intent") ?? "send");
  const next = safeNext(String(formData.get("next") ?? ""));

  if (intent === "back") return { step: "email" };

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!z.string().email().max(200).safeParse(email).success) {
    return { step: "email", error: "Enter a valid email address." };
  }

  const supabase = await createClient();

  if (intent === "send") {
    const { data: allowed, error: domainError } = await supabase.rpc("is_email_allowed", { p_email: email });
    if (domainError) {
      return { step: "email", email, error: "We could not check your email address. Please try again in a moment." };
    }
    if (!allowed) {
      return { step: "email", email, error: "Please sign in with your university email address." };
    }

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${siteUrl()}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`,
      },
    });
    if (error) {
      const wait = /rate|seconds|too many/i.test(error.message);
      return {
        step: "email",
        email,
        error: wait
          ? "Too many attempts. Please wait a minute and try again."
          : "We could not send the email. Check the address and try again.",
      };
    }
    return { step: "code", email, message: "We sent you an email with a sign-in link and a code." };
  }

  // intent === "verify"
  const token = String(formData.get("token") ?? "").replace(/\s+/g, "");
  if (!/^\d{6,10}$/.test(token)) {
    return { step: "code", email, error: "Enter the numeric code from the email." };
  }
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.user) {
    return { step: "code", email, error: "That code is not valid or has expired. Request a new one." };
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  redirect(next ?? homeFor(profile?.role));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
