import { cookies } from "next/headers";

// Remembers, on this device, the newest thing already looked at per person:
// new items ("new") or gifts bought for them ("bought"), each in its own cookie,
// as "<person id>-<time in ms, base 36>" joined with "_".
const MAX_PEOPLE = 60;

export type SeenKind = "new" | "bought";

const cookieName = (userId: string, kind: SeenKind) =>
  `gift_seen_${kind === "bought" ? "b_" : ""}${userId.slice(0, 8)}`;
const shortId = (personId: string) => personId.replaceAll("-", "");

export async function getSeen(userId: string, kind: SeenKind = "new") {
  const value = (await cookies()).get(cookieName(userId, kind))?.value || "";
  const seen = new Map<string, number>();
  for (const entry of value.split("_")) {
    const [person, time] = entry.split("-");
    const ms = parseInt(time, 36);
    if (person && ms > 0) seen.set(person, ms);
  }
  return (personId: string) => seen.get(shortId(personId)) || 0;
}

// Only call from a Server Action.
export async function saveSeen(
  userId: string,
  personId: string,
  upTo: number,
  kind: SeenKind = "new"
) {
  const store = await cookies();
  const person = shortId(personId);
  const others = (store.get(cookieName(userId, kind))?.value || "")
    .split("_")
    .filter((entry) => entry && !entry.startsWith(`${person}-`));
  store.set(
    cookieName(userId, kind),
    [...others, `${person}-${upTo.toString(36)}`].slice(-MAX_PEOPLE).join("_"),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    }
  );
}
