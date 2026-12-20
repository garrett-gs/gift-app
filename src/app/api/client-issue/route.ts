// Puts camera problems from people's phones in the server log so they can be
// diagnosed. Only a short error name is kept, nothing about the person.
export async function POST(request: Request) {
  const { kind, name } = await request.json().catch(() => ({}));
  if (kind === "camera" && typeof name === "string" && /^[A-Za-z]{1,40}$/.test(name)) {
    console.error(`[client-issue] camera ${name}`);
  }
  return new Response(null, { status: 204 });
}
