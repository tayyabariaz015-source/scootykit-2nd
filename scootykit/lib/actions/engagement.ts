"use server";
import { contactSchema, newsletterSchema, unsubscribeSchema } from "@/lib/validation/schemas";
import { getStoreSettings } from "@/lib/data/settings";
import { normalizePakistaniPhone } from "@/lib/commerce/phone";
import { fieldErrors } from "@/lib/validation/helpers";
import { rateLimit } from "@/lib/rate-limit";
import { createAdminClient, isServiceRoleConfigured } from "@/lib/supabase/admin";
import type { ActionResult } from "@/types";

const SUBSCRIBED = "You're subscribed! We'll only email you about new arrivals and offers.";

/** Hidden field that people never see or fill; simple bots do. */
const isBot = (formData: FormData) => String(formData.get("company") ?? "") !== "";

export async function subscribeNewsletter(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = newsletterSchema.safeParse({ email: formData.get("email") ?? "" });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid email" };
  // A bot gets the normal answer, so it learns nothing, and nothing is stored.
  if (isBot(formData)) return { ok: true, message: SUBSCRIBED };
  if (!isServiceRoleConfigured()) return { ok: false, error: "Newsletter signup isn't available yet." };
  if (!(await getStoreSettings()).newsletter_enabled) return { ok: false, error: "Newsletter sign-ups are paused right now." };
  if (!(await rateLimit("newsletter", 5, 600))) return { ok: false, error: "Too many attempts. Please try again later." };

  const admin = createAdminClient();
  const email = parsed.data.email;
  const { data: existing, error: readError } = await admin.from("newsletter_subscribers").select("id,status").ilike("email", email.replace(/[\\%_]/g, "\\$&")).maybeSingle();
  if (readError) {
    console.error("[newsletter]", readError);
    return { ok: false, error: "Couldn't subscribe right now. Please try again." };
  }
  // No duplicates: an existing address is re-activated, never added twice. The answer is the same either way,
  // so the form can't be used to find out who is on the list.
  const { error } = existing
    ? existing.status === "subscribed"
      ? { error: null }
      : await admin.from("newsletter_subscribers").update({ status: "subscribed", unsubscribed_at: null, source: "website" }).eq("id", existing.id)
    : await admin.from("newsletter_subscribers").insert({ email, status: "subscribed", source: "website" });
  if (error && error.code !== "23505") {
    console.error("[newsletter]", error);
    return { ok: false, error: "Couldn't subscribe right now. Please try again." };
  }
  return { ok: true, message: SUBSCRIBED };
}

/** One-click unsubscribe from the personal link. Same answer for unknown tokens. */
export async function unsubscribeNewsletter(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = unsubscribeSchema.safeParse({ token: formData.get("token") ?? "" });
  if (!parsed.success) return { ok: false, error: "This unsubscribe link isn't valid." };
  if (!isServiceRoleConfigured()) return { ok: false, error: "Unsubscribing isn't available right now." };
  if (!(await rateLimit("unsubscribe", 20, 600))) return { ok: false, error: "Too many attempts. Please try again later." };
  const { error } = await createAdminClient()
    .from("newsletter_subscribers")
    .update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() })
    .eq("unsubscribe_token", parsed.data.token)
    .eq("status", "subscribed");
  if (error) {
    console.error("[unsubscribe]", error);
    return { ok: false, error: "Couldn't unsubscribe right now. Please try again." };
  }
  return { ok: true, message: "You're unsubscribed. You won't receive our newsletter any more." };
}

export async function sendContactMessage(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = contactSchema.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    subject: formData.get("subject") ?? "",
    message: formData.get("message") ?? "",
  });
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  }
  if (isBot(formData)) return { ok: true, message: "Thanks! Your message has been sent. We'll get back to you soon." };
  if (!parsed.data.email && !parsed.data.phone) {
    return { ok: false, error: "Add an email or phone number so we can reply.", fieldErrors: { email: ["Email or phone required"] } };
  }
  if (!isServiceRoleConfigured()) return { ok: false, error: "The contact form isn't available yet." };
  if (!(await rateLimit("contact", 5, 3600))) return { ok: false, error: "Too many messages. Please try again later." };

  const { error } = await createAdminClient()
    .from("contact_messages")
    .insert({
      name: parsed.data.name,
      email: parsed.data.email || null,
      phone: parsed.data.phone ? normalizePakistaniPhone(parsed.data.phone) : null,
      subject: parsed.data.subject || null,
      message: parsed.data.message,
    });
  if (error) {
    console.error("[contact]", error);
    return { ok: false, error: "Couldn't send your message. Please try again." };
  }
  return { ok: true, message: "Thanks! Your message has been sent. We'll get back to you soon." };
}
