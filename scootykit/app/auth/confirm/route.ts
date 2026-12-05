import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

/**
 * Handles Supabase email links (sign-up confirmation & password recovery).
 * Supports both the token_hash flow (recommended for SSR) and the PKCE code flow.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"), "/account");

  if (!isSupabaseConfigured()) return NextResponse.redirect(new URL("/login", origin));

  const supabase = await createClient();
  let ok = false;
  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  if (ok) {
    const dest = type === "recovery" ? "/reset-password" : next;
    return NextResponse.redirect(new URL(dest, origin));
  }
  return NextResponse.redirect(new URL("/login?error=link_expired", origin));
}
