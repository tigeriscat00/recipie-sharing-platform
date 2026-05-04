import { toggleFollow } from "@/lib/recipes-store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = await toggleFollow(body.viewer ?? "", body.target ?? "");
    return Response.json(result);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not update follow status.";
    return Response.json({ error: message }, { status: 400 });
  }
}
