import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Choose a New Password",
};

// Reached from the password-reset email (the link signs them in first) or
// from Profile → Change password. Signed-out visitors are sent to /login by
// the auth middleware.
export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
