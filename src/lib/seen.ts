import { cookies } from "next/headers";

// Remembers, on this device, the newest item already looked at per person.
// Stored in a cookie as "<person id>-<time in ms, base 36>" joined with "_".
const MAX_PEOPLE = 60;

const cookieName = (userId: string) => `gift_seen_${userId.slice(0, 8)}`;
const shortId = (personId: string) => personId.replaceAll("-", "");

export async function getSeen(userId: string) {
  const value = (await cookies()).get(cookieName(userId))?.value || "";
  const seen = new Map<string, number>();
  for (const entry of value.split("_")) {
    const [person, time] = entry.split("-");
    const ms = parseInt(time, 36);
    if (person && ms > 0) seen.set(person, ms);
  }
  return (personId: string) => seen.get(shortId(personId)) || 0;
}

// Only call from a Server Action.
export async function saveSeen(userId: string, personId: string, upTo: number) {
  const store = await cookies();
  const person = shortId(personId);
  const others = (store.get(cookieName(userId))?.value || "")
    .split("_")
    .filter((entry) => entry && !entry.startsWith(`${person}-`));
  store.set(
    cookieName(userId),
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
