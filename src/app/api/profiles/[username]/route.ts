import { getProfile } from "@/lib/recipes-store";

type Context = {
  params: Promise<{ username: string }>;
};

export async function GET(request: Request, context: Context) {
  try {
    const { username } = await context.params;
    const { searchParams } = new URL(request.url);
    const viewer = searchParams.get("viewer") ?? "";

    const profile = await getProfile(username, viewer);
    return Response.json({ profile });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not load profile.";
    return Response.json({ error: message }, { status: 400 });
  }
}
