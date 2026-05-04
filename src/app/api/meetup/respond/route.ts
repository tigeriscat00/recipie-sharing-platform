import { respondInvite } from "@/lib/meetup-store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const invite = await respondInvite(
      body.inviteId ?? "",
      body.username ?? "",
      Boolean(body.accept),
    );
    return Response.json({ invite });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not update invite.";
    return Response.json({ error: message }, { status: 400 });
  }
}
