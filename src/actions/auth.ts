"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { normalizePhone } from "@/lib/parse-vcf";
import { signUpSchema, signInSchema, resetPasswordSchema } from "@/lib/validators/auth";
import type { ActionResult } from "@/lib/types";

async function requestOrigin(): Promise<string> {
  const h = await headers();
  return (
    h.get("origin") ||
    (h.get("host") ? `https://${h.get("host")}` : "https://give-a-gift.app")
  );
}

// Only allow same-site relative paths ("/invite/abc"), never "//evil.com".
function safeNext(value: unknown): string | null {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : null;
}

export async function signUp(
  formData: FormData
): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  const raw = {
    email: formData.get("email"),
    password: formData.get("password"),
    displayName: formData.get("displayName"),
  };

  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  // After confirming their email, send them back to where they started
  // (e.g. the invite they were accepting) instead of the dashboard.
  const next = safeNext(formData.get("next")) || "/dashboard";
  const origin = await requestOrigin();

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        display_name: parsed.data.displayName,
        // Saved to the profile by the handle_new_user trigger, so friends
        // can find them from their phone contacts.
        phone: normalizePhone(String(formData.get("phone") || "")),
      },
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    return { success: false, error: error.message };
  }

  // With "Confirm email" off in Supabase, signUp signs them in right away.
  return { success: true, data: { needsConfirmation: !data.session } };
}

export async function signIn(formData: FormData): Promise<ActionResult> {
  const raw = {
    email: formData.get("email"),
    password: formData.get("password"),
  };

  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: undefined };
}

export async function resetPassword(formData: FormData): Promise<ActionResult> {
  const raw = {
    email: formData.get("email"),
  };

  const parsed = resetPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  // The emailed link signs them in, then lands on the "choose a new
  // password" screen. (This runs on the server, so there's no window.origin.)
  const origin = await requestOrigin();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: undefined };
}

export async function updatePassword(formData: FormData): Promise<ActionResult> {
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirm") || "");
  if (password.length < 6) {
    return { success: false, error: "Password must be at least 6 characters" };
  }
  if (password !== confirm) {
    return { success: false, error: "Passwords don't match" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data: undefined };
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
