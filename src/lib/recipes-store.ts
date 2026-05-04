import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type RecipeComment = {
  id: string;
  author: string;
  text: string;
  createdAt: string;
};

export type Recipe = {
  id: string;
  title: string;
  author: string;
  imageUrl: string;
  videoUrl: string;
  ingredients: string[];
  instructions: string;
  createdAt: string;
  likes: string[];
  comments: RecipeComment[];
};

export type FeedRecipe = Recipe & {
  likedByViewer: boolean;
  authorFollowedByViewer: boolean;
};

export type Profile = {
  username: string;
  posts: number;
  followers: number;
  following: number;
  isViewerFollowing: boolean;
};

type SocialData = {
  recipes: Recipe[];
  follows: Record<string, string[]>;
};

export type RecipeInput = {
  title: string;
  author: string;
  imageUrl?: string;
  videoUrl?: string;
  ingredientsText: string;
  instructions: string;
};

const dataDir = path.join(process.cwd(), "data");
const socialFile = path.join(dataDir, "social-data.json");

const seedData: SocialData = {
  recipes: [
    {
      id: randomUUID(),
      title: "Creamy Garlic Pasta",
      author: "Ava",
      imageUrl:
        "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=1200&q=80",
      videoUrl: "https://www.youtube.com/watch?v=NoX7AcfB9R0",
      ingredients: [
        "8 oz spaghetti",
        "4 garlic cloves, minced",
        "1 cup heavy cream",
        "1/2 cup grated parmesan",
        "Salt and black pepper",
      ],
      instructions:
        "Cook pasta in salted water. Saute garlic, add cream, and simmer for 3 minutes. Stir in parmesan and season. Toss with pasta and serve warm.",
      createdAt: new Date().toISOString(),
      likes: ["Noah"],
      comments: [],
    },
    {
      id: randomUUID(),
      title: "Sheet Pan Lemon Chicken",
      author: "Noah",
      imageUrl:
        "https://images.unsplash.com/photo-1598514982841-1bf74e9f2c5f?auto=format&fit=crop&w=1200&q=80",
      videoUrl: "",
      ingredients: [
        "4 chicken thighs",
        "1 lemon, sliced",
        "1 lb baby potatoes",
        "2 tbsp olive oil",
        "1 tsp dried oregano",
      ],
      instructions:
        "Toss chicken and potatoes with oil and oregano. Arrange on a sheet pan with lemon slices. Roast at 425F until chicken reaches 165F and potatoes are tender.",
      createdAt: new Date().toISOString(),
      likes: ["Ava", "Mia"],
      comments: [
        {
          id: randomUUID(),
          author: "Mia",
          text: "Tried this last night and it was amazing.",
          createdAt: new Date().toISOString(),
        },
      ],
    },
  ],
  follows: {
    Mia: ["Ava"],
    Noah: ["Ava"],
  },
};

function normalizeInput(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function parseIngredients(ingredientsText: string): string[] {
  return ingredientsText
    .split("\n")
    .map((ingredient) => ingredient.trim())
    .filter(Boolean);
}

function parseImageUrl(value: string): string {
  const url = value.trim();
  if (!url) {
    return "";
  }
  if (!/^https?:\/\//i.test(url)) {
    throw new Error("Image URL must start with http:// or https://.");
  }
  return url;
}

function parseVideoUrl(value: string): string {
  const url = value.trim();
  if (!url) {
    return "";
  }

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes("youtube.com") || host.includes("youtu.be")) {
      return url;
    }
    throw new Error("Video URL must be a YouTube link.");
  } catch {
    throw new Error("Video URL must be a valid YouTube link.");
  }
}

function sanitizeUsername(value: string): string {
  const normalized = normalizeInput(value);
  if (!normalized || normalized.length < 2) {
    throw new Error("Username must be at least 2 characters.");
  }
  return normalized;
}

async function ensureSocialFile() {
  await mkdir(dataDir, { recursive: true });

  try {
    await readFile(socialFile, "utf-8");
  } catch {
    await writeFile(socialFile, JSON.stringify(seedData, null, 2), "utf-8");
  }
}

async function readSocialData(): Promise<SocialData> {
  await ensureSocialFile();
  const raw = await readFile(socialFile, "utf-8");
  return JSON.parse(raw) as SocialData;
}

async function saveSocialData(data: SocialData) {
  await writeFile(socialFile, JSON.stringify(data, null, 2), "utf-8");
}

function isFollowing(data: SocialData, viewer: string, target: string) {
  const followList = data.follows[viewer] ?? [];
  return followList.includes(target);
}

export async function getFeed(viewer = ""): Promise<FeedRecipe[]> {
  const data = await readSocialData();
  const cleanViewer = viewer.trim();

  return data.recipes
    .sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    })
    .map((recipe) => {
      const likes = recipe.likes ?? [];
      const comments = recipe.comments ?? [];

      return {
        ...recipe,
        imageUrl: recipe.imageUrl ?? "",
        videoUrl: recipe.videoUrl ?? "",
        likes,
        comments,
        likedByViewer: cleanViewer ? likes.includes(cleanViewer) : false,
        authorFollowedByViewer: cleanViewer
          ? isFollowing(data, cleanViewer, recipe.author)
          : false,
      };
    });
}

export function validateRecipeInput(input: RecipeInput): string | null {
  const title = normalizeInput(input.title);
  const author = normalizeInput(input.author);
  const instructions = input.instructions.trim();
  const ingredients = parseIngredients(input.ingredientsText);

  if (!title || title.length < 3) {
    return "Title must be at least 3 characters.";
  }
  if (!author || author.length < 2) {
    return "Author name must be at least 2 characters.";
  }
  if (ingredients.length < 2) {
    return "Add at least 2 ingredients (one per line).";
  }
  if (!instructions || instructions.length < 20) {
    return "Instructions must be at least 20 characters.";
  }

  return null;
}

export async function addRecipe(input: RecipeInput): Promise<Recipe> {
  const error = validateRecipeInput(input);
  if (error) {
    throw new Error(error);
  }

  const data = await readSocialData();
  const author = sanitizeUsername(input.author);
  const recipe: Recipe = {
    id: randomUUID(),
    title: normalizeInput(input.title),
    author,
    imageUrl: parseImageUrl(input.imageUrl ?? ""),
    videoUrl: parseVideoUrl(input.videoUrl ?? ""),
    ingredients: parseIngredients(input.ingredientsText),
    instructions: input.instructions.trim(),
    createdAt: new Date().toISOString(),
    likes: [],
    comments: [],
  };

  data.recipes = [recipe, ...data.recipes];
  await saveSocialData(data);

  return recipe;
}

export async function toggleRecipeLike(recipeId: string, username: string) {
  const user = sanitizeUsername(username);
  const data = await readSocialData();
  const recipe = data.recipes.find((item) => item.id === recipeId);

  if (!recipe) {
    throw new Error("Recipe not found.");
  }

  if (recipe.likes.includes(user)) {
    recipe.likes = recipe.likes.filter((entry) => entry !== user);
  } else {
    recipe.likes.push(user);
  }

  await saveSocialData(data);
  return recipe;
}

export async function addRecipeComment(
  recipeId: string,
  username: string,
  text: string,
) {
  const user = sanitizeUsername(username);
  const cleanText = text.trim();
  if (cleanText.length < 2) {
    throw new Error("Comment must be at least 2 characters.");
  }

  const data = await readSocialData();
  const recipe = data.recipes.find((item) => item.id === recipeId);
  if (!recipe) {
    throw new Error("Recipe not found.");
  }

  recipe.comments = [
    ...recipe.comments,
    {
      id: randomUUID(),
      author: user,
      text: cleanText,
      createdAt: new Date().toISOString(),
    },
  ];

  await saveSocialData(data);
  return recipe;
}

export async function toggleFollow(viewer: string, target: string) {
  const cleanViewer = sanitizeUsername(viewer);
  const cleanTarget = sanitizeUsername(target);

  if (cleanViewer === cleanTarget) {
    throw new Error("You cannot follow yourself.");
  }

  const data = await readSocialData();
  const follows = data.follows[cleanViewer] ?? [];

  if (follows.includes(cleanTarget)) {
    data.follows[cleanViewer] = follows.filter(
      (entry) => entry !== cleanTarget,
    );
  } else {
    data.follows[cleanViewer] = [...follows, cleanTarget];
  }

  await saveSocialData(data);
  return {
    viewer: cleanViewer,
    target: cleanTarget,
    isFollowing: data.follows[cleanViewer].includes(cleanTarget),
  };
}

export async function getProfile(
  username: string,
  viewer = "",
): Promise<Profile> {
  const cleanUsername = sanitizeUsername(username);
  const cleanViewer = viewer.trim();
  const data = await readSocialData();

  const posts = data.recipes.filter(
    (recipe) => recipe.author === cleanUsername,
  ).length;
  const followers = Object.values(data.follows).filter((following) =>
    following.includes(cleanUsername),
  ).length;
  const following = (data.follows[cleanUsername] ?? []).length;

  return {
    username: cleanUsername,
    posts,
    followers,
    following,
    isViewerFollowing: cleanViewer
      ? (data.follows[cleanViewer] ?? []).includes(cleanUsername)
      : false,
  };
}
