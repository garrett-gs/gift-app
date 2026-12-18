import type { createClient } from "@/lib/supabase/server";
import { getPeople } from "@/lib/people";

type Client = Awaited<ReturnType<typeof createClient>>;

type InvitationSummary = {
  registry_title: string | null;
  owner_name: string | null;
  expires_at: string;
};

// Invitations can only be looked up by their exact token (migration 00010).
// The table query is a fallback for before that migration has been run.
export async function getInvitation(
  supabase: Client,
  token: string
): Promise<InvitationSummary | null> {
  const { data, error } = await supabase.rpc("get_invitation", { p_token: token });
  if (!error) return data as InvitationSummary | null;

  const { data: invitation } = await supabase
    .from("invitations")
    .select("registry_id, expires_at")
    .eq("invite_token", token)
    .single();
  if (!invitation) return null;

  const { data: registry } = await supabase
    .from("registries")
    .select("title, owner_id")
    .eq("id", invitation.registry_id)
    .single();
  const [owner] = registry ? await getPeople(supabase, [registry.owner_id]) : [];

  return {
    registry_title: registry?.title || null,
    owner_name: owner?.display_name || null,
    expires_at: invitation.expires_at,
  };
}
