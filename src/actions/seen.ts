"use server";

import { createClient } from "@/lib/supabase/server";
import { saveSeen } from "@/lib/seen";

export async function markPersonSeen(personId: string, upTo: number) {
  if (!/^[0-9a-f-]{36}$/i.test(personId) || !Number.isSafeInteger(upTo) || upTo <= 0) {
    return;
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) await saveSeen(user.id, personId, upTo);
}
