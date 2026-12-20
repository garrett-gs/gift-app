"use server";

import { createClient } from "@/lib/supabase/server";
import { saveSeen, type SeenKind } from "@/lib/seen";

async function mark(personId: string, upTo: number, kind: SeenKind) {
  if (!/^[0-9a-f-]{36}$/i.test(personId) || !Number.isSafeInteger(upTo) || upTo <= 0) {
    return;
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) await saveSeen(user.id, personId, upTo, kind);
}

export async function markPersonSeen(personId: string, upTo: number) {
  await mark(personId, upTo, "new");
}

export async function markBoughtSeen(personId: string, upTo: number) {
  await mark(personId, upTo, "bought");
}
