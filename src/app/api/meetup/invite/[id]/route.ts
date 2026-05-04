import { assertRoomMember, getInvite } from "@/lib/meetup-store";

type Context = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const user = searchParams.get("user") ?? "";
    await assertRoomMember(id, user);
    const invite = await getInvite(id);
    return Response.json({ invite });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not load meetup.";
    return Response.json({ error: message }, { status: 400 });
  }
}
