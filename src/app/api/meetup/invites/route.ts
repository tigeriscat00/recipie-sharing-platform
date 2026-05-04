import { listInvitesForUser } from "@/lib/meetup-store";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const user = searchParams.get("user") ?? "";
    const result = await listInvitesForUser(user);
    return Response.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not load invites.";
    return Response.json({ error: message }, { status: 400 });
  }
}
