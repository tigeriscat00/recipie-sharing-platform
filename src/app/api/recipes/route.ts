import {
  addRecipe,
  addRecipeComment,
  getFeed,
  toggleRecipeLike,
} from "@/lib/recipes-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const viewer = searchParams.get("viewer") ?? "";
  const recipes = await getFeed(viewer);
  return Response.json({ recipes });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const recipe = await addRecipe({
      title: body.title ?? "",
      author: body.author ?? "",
      imageUrl: body.imageUrl ?? "",
      videoUrl: body.videoUrl ?? "",
      ingredientsText: body.ingredientsText ?? "",
      instructions: body.instructions ?? "",
    });

    return Response.json({ recipe }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not create recipe.";

    return Response.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const action = body.action as string;

    if (action === "like") {
      const recipe = await toggleRecipeLike(
        body.recipeId ?? "",
        body.username ?? "",
      );
      return Response.json({ recipe });
    }

    if (action === "comment") {
      const recipe = await addRecipeComment(
        body.recipeId ?? "",
        body.username ?? "",
        body.text ?? "",
      );
      return Response.json({ recipe });
    }

    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not update recipe.";
    return Response.json({ error: message }, { status: 400 });
  }
}
