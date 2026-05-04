import { createInvite } from "@/lib/meetup-store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const invite = await createInvite(body.from ?? "", body.to ?? "");
    return Response.json({ invite }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not create invite.";
    return Response.json({ error: message }, { status: 400 });
  }
}
