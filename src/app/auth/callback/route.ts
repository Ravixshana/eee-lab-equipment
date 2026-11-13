import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/lib/env";
import { homeFor } from "@/lib/auth";
import { safeNext } from "@/lib/ids";
import { createClient } from "@/lib/supabase/server";

/** The sign-in link in the email lands here with a one-time code. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const next = safeNext(params.get("next"));
  // Redirect to the public address, not the internal one behind a proxy.
  const base = siteUrl();

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
      return NextResponse.redirect(`${base}${next ?? homeFor(profile?.role)}`);
    }
  }
  return NextResponse.redirect(`${base}/login?error=link`);
}
