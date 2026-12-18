import { createClient } from "@/lib/supabase/server";
import { getInvitation } from "@/lib/invitation";
import { redirect } from "next/navigation";
import { AcceptInvite } from "@/components/invitations/accept-invite";
import { Gift } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Accept Invitation",
};

type Props = {
  params: Promise<{ token: string }>;
};

export default async function InvitePage({ params }: Props) {
  const { token } = await params;
  const supabase = await createClient();

  // Check if user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Logged-out visitors can't read invitations yet (RLS), so send them
  // through sign-up first; they come back here afterwards.
  if (!user) {
    redirect(`/signup?next=/invite/${token}`);
  }

  // Look up the invitation
  const invitation = await getInvitation(supabase, token);

  if (!invitation) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4">
        <div className="text-center">
          <Gift className="mx-auto h-12 w-12 text-muted-foreground" />
          <h1 className="mt-4 text-2xl font-bold">Invalid invitation</h1>
          <p className="mt-2 text-muted-foreground">
            This invitation link is invalid or has expired.
          </p>
          <Link href="/" className="mt-4 inline-block text-primary hover:underline">
            Go home
          </Link>
        </div>
      </div>
    );
  }

  // Check if expired
  if (new Date(invitation.expires_at) < new Date()) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4">
        <div className="text-center">
          <Gift className="mx-auto h-12 w-12 text-muted-foreground" />
          <h1 className="mt-4 text-2xl font-bold">Invitation expired</h1>
          <p className="mt-2 text-muted-foreground">
            This invitation has expired. Ask the registry owner for a new link.
          </p>
          <Link href="/" className="mt-4 inline-block text-primary hover:underline">
            Go home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <AcceptInvite
        token={token}
        registryTitle={invitation.registry_title || "Gift Registry"}
        ownerName={invitation.owner_name || "Someone"}
      />
    </div>
  );
}
