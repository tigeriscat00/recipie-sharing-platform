"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type RecipeComment = {
  id: string;
  author: string;
  text: string;
  createdAt: string;
};

type Recipe = {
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
  likedByViewer: boolean;
  authorFollowedByViewer: boolean;
};

type Profile = {
  username: string;
  posts: number;
  followers: number;
  following: number;
  isViewerFollowing: boolean;
};

type MeetupInviteRow = {
  id: string;
  from: string;
  to: string;
  status: string;
  createdAt: string;
};

const emptyForm = {
  title: "",
  author: "",
  imageUrl: "",
  videoUrl: "",
  ingredientsText: "",
  instructions: "",
};
const placeholderCaptionTrack = "data:text/vtt,WEBVTT";

function getYoutubeEmbedUrl(url: string): string | null {
  const cleanUrl = url.trim();
  if (!cleanUrl) {
    return null;
  }

  try {
    const parsed = new URL(cleanUrl);
    const host = parsed.hostname.toLowerCase();
    let videoId = "";

    if (host.includes("youtu.be")) {
      videoId = parsed.pathname.replace("/", "");
    } else if (host.includes("youtube.com")) {
      if (parsed.pathname === "/watch") {
        videoId = parsed.searchParams.get("v") ?? "";
      } else if (parsed.pathname.startsWith("/shorts/")) {
        videoId = parsed.pathname.split("/shorts/")[1] ?? "";
      } else if (parsed.pathname.startsWith("/embed/")) {
        videoId = parsed.pathname.split("/embed/")[1] ?? "";
      }
    }

    const normalizedId = videoId.split(/[?&/]/)[0]?.trim() ?? "";
    if (!normalizedId) {
      return null;
    }

    return `https://www.youtube.com/embed/${normalizedId}`;
  } catch {
    return null;
  }
}

export default function FoodstagramPage() {
  const router = useRouter();
  const [viewer, setViewer] = useState("ChefGuest");
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [isRecorderSupported, setIsRecorderSupported] = useState(false);
  const [isPreparingRecorder, setIsPreparingRecorder] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState("");
  const [recordingError, setRecordingError] = useState("");
  const [musicUrlInput, setMusicUrlInput] = useState("");
  const [musicEmbedUrl, setMusicEmbedUrl] = useState("");
  const [musicError, setMusicError] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>(
    {},
  );
  const [formData, setFormData] = useState(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [meetupOpen, setMeetupOpen] = useState(false);
  const [meetupTarget, setMeetupTarget] = useState("");
  const [meetupBusy, setMeetupBusy] = useState(false);
  const [meetupNotice, setMeetupNotice] = useState("");
  const [meetupIncoming, setMeetupIncoming] = useState<MeetupInviteRow[]>([]);
  const [meetupOutgoing, setMeetupOutgoing] = useState<MeetupInviteRow[]>([]);
  const [meetupAccepted, setMeetupAccepted] = useState<MeetupInviteRow[]>([]);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    const canRecord =
      typeof window !== "undefined" &&
      "MediaRecorder" in window &&
      Boolean(navigator.mediaDevices?.getUserMedia);

    setIsRecorderSupported(canRecord);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
      }
      if (recordedVideoUrl) {
        URL.revokeObjectURL(recordedVideoUrl);
      }
    };
  }, [recordedVideoUrl]);

  const loadRecipes = useCallback(async (username: string) => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const query = encodeURIComponent(username.trim());
      const response = await fetch(`/api/recipes?viewer=${query}`);
      const data = (await response.json()) as { recipes: Recipe[] };
      setRecipes(data.recipes);
    } catch {
      setErrorMessage("Could not load recipes right now.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadProfile = useCallback(async (username: string) => {
    try {
      const query = encodeURIComponent(username.trim());
      const response = await fetch(`/api/profiles/${query}?viewer=${query}`);
      const data = (await response.json()) as {
        profile?: Profile;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error ?? "Could not load profile.");
      }
      setProfile(data.profile ?? null);
    } catch {
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    const activeUser = viewer.trim() || "ChefGuest";
    loadRecipes(activeUser);
    loadProfile(activeUser);
  }, [loadProfile, loadRecipes, viewer]);

  const refreshMeetupInvites = useCallback(async () => {
    const activeUser = viewer.trim() || "ChefGuest";
    try {
      const query = encodeURIComponent(activeUser);
      const response = await fetch(`/api/meetup/invites?user=${query}`);
      const data = (await response.json()) as {
        incoming?: MeetupInviteRow[];
        outgoing?: MeetupInviteRow[];
        accepted?: MeetupInviteRow[];
        error?: string;
      };
      if (!response.ok) {
        return;
      }
      setMeetupIncoming(data.incoming ?? []);
      setMeetupOutgoing(data.outgoing ?? []);
      setMeetupAccepted(data.accepted ?? []);
    } catch {
      // ignore polling errors
    }
  }, [viewer]);

  useEffect(() => {
    void refreshMeetupInvites();
    const timer = setInterval(() => {
      void refreshMeetupInvites();
    }, 2500);
    return () => clearInterval(timer);
  }, [refreshMeetupInvites]);

  async function sendMeetupInvite() {
    setMeetupBusy(true);
    setMeetupNotice("");
    try {
      const from = viewer.trim() || "ChefGuest";
      const response = await fetch("/api/meetup/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: meetupTarget }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(data.error ?? "Could not send invite.");
      }
      setMeetupNotice("Invite sent! They can accept from their Meet up panel.");
      setMeetupTarget("");
      await refreshMeetupInvites();
    } catch (error) {
      setMeetupNotice(
        error instanceof Error ? error.message : "Invite failed.",
      );
    } finally {
      setMeetupBusy(false);
    }
  }

  async function respondMeetupInvite(inviteId: string, accept: boolean) {
    setMeetupBusy(true);
    setMeetupNotice("");
    try {
      const user = viewer.trim() || "ChefGuest";
      const response = await fetch("/api/meetup/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteId, username: user, accept }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(data.error ?? "Could not respond.");
      }
      if (accept) {
        router.push(
          `/meetup/${encodeURIComponent(inviteId)}?u=${encodeURIComponent(user)}`,
        );
      } else {
        setMeetupNotice("Invite declined.");
      }
      await refreshMeetupInvites();
    } catch (error) {
      setMeetupNotice(
        error instanceof Error ? error.message : "Response failed.",
      );
    } finally {
      setMeetupBusy(false);
    }
  }

  function updateRecipe(updated: Recipe) {
    setRecipes((current) =>
      current.map((recipe) =>
        recipe.id === updated.id
          ? {
              ...updated,
              likedByViewer: updated.likes.includes(viewer),
              authorFollowedByViewer:
                recipe.author === updated.author
                  ? recipe.authorFollowedByViewer
                  : false,
            }
          : recipe,
      ),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const activeUser = viewer.trim() || "ChefGuest";
      const response = await fetch("/api/recipes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          author: activeUser,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        recipe?: Recipe;
      };
      if (!response.ok) {
        throw new Error(data.error ?? "Could not submit recipe.");
      }

      if (data.recipe) {
        setRecipes((current) => [
          {
            ...(data.recipe as Recipe),
            likedByViewer: false,
            authorFollowedByViewer: false,
          },
          ...current,
        ]);
      }
      setFormData(emptyForm);
      loadProfile(activeUser);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not submit recipe.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggleLike(recipeId: string) {
    try {
      const response = await fetch("/api/recipes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "like",
          recipeId,
          username: viewer.trim() || "ChefGuest",
        }),
      });
      const data = (await response.json()) as {
        recipe?: Recipe;
        error?: string;
      };
      if (!response.ok || !data.recipe) {
        throw new Error(data.error ?? "Could not update like.");
      }
      updateRecipe(data.recipe);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Like failed.");
    }
  }

  async function handleAddComment(recipeId: string) {
    const text = (commentDrafts[recipeId] ?? "").trim();
    if (!text) {
      return;
    }

    try {
      const response = await fetch("/api/recipes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "comment",
          recipeId,
          username: viewer.trim() || "ChefGuest",
          text,
        }),
      });
      const data = (await response.json()) as {
        recipe?: Recipe;
        error?: string;
      };
      if (!response.ok || !data.recipe) {
        throw new Error(data.error ?? "Could not add comment.");
      }
      updateRecipe(data.recipe);
      setCommentDrafts((current) => ({ ...current, [recipeId]: "" }));
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Comment failed.",
      );
    }
  }

  async function handleToggleFollow(target: string) {
    if (target === viewer.trim()) {
      return;
    }

    try {
      const response = await fetch("/api/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          viewer: viewer.trim() || "ChefGuest",
          target,
        }),
      });
      const data = (await response.json()) as {
        isFollowing?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error ?? "Could not update follow.");
      }

      setRecipes((current) =>
        current.map((recipe) =>
          recipe.author === target
            ? { ...recipe, authorFollowedByViewer: Boolean(data.isFollowing) }
            : recipe,
        ),
      );
      loadProfile(viewer.trim() || "ChefGuest");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Follow failed.",
      );
    }
  }

  function handleSetMusic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const embedUrl = getYoutubeEmbedUrl(musicUrlInput);
    if (!embedUrl) {
      setMusicError("Please enter a valid YouTube URL.");
      return;
    }

    setMusicEmbedUrl(embedUrl);
    setMusicError("");
  }

  async function startRecording() {
    if (!isRecorderSupported) {
      setRecordingError("Recorder is not supported in this browser.");
      return;
    }

    try {
      setRecordingError("");
      setIsPreparingRecorder(true);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      streamRef.current = stream;

      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
      }

      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";

      const mediaRecorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      );
      mediaRecorderRef.current = mediaRecorder;
      recordingChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordingChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(recordingChunksRef.current, {
          type: mediaRecorder.mimeType || "video/webm",
        });

        if (recordedVideoUrl) {
          URL.revokeObjectURL(recordedVideoUrl);
        }

        const localUrl = URL.createObjectURL(blob);
        setRecordedVideoUrl(localUrl);
        setIsRecording(false);

        if (streamRef.current) {
          for (const track of streamRef.current.getTracks()) {
            track.stop();
          }
          streamRef.current = null;
        }
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = null;
        }
      };

      mediaRecorder.onerror = () => {
        setRecordingError("Recording failed. Please try again.");
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch {
      setRecordingError("Could not access camera/microphone.");
    } finally {
      setIsPreparingRecorder(false);
    }
  }

  function stopRecording() {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
  }

  function deleteRecording() {
    if (recordedVideoUrl) {
      URL.revokeObjectURL(recordedVideoUrl);
    }
    setRecordedVideoUrl("");
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1800&q=80')",
        }}
      />
      <div className="absolute inset-0 bg-black/55" />

      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-8">
        <section className="rounded-2xl border border-zinc-200/40 bg-white/90 p-6 shadow-xl backdrop-blur-sm dark:border-zinc-800/60 dark:bg-zinc-950/80">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="text-3xl font-bold text-zinc-900 dark:text-zinc-100">
              Public Recipe Feed
            </h1>
            <button
              type="button"
              onClick={() => {
                setMeetupOpen(true);
                setMeetupNotice("");
              }}
              className="rounded-full bg-gradient-to-r from-orange-500 to-rose-500 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:opacity-95"
            >
              Meet up
            </button>
          </div>
          <p className="mt-2 max-w-2xl text-zinc-600 dark:text-zinc-400">
            Instagram style for food lovers: anyone can post recipes and
            everyone can discover them in one global timeline.
          </p>
          <div className="mt-5 rounded-xl bg-orange-100/80 p-4 text-sm text-zinc-800 dark:bg-orange-900/30 dark:text-zinc-100">
            <p className="font-semibold">Fun Quick Tutorial</p>
            <p className="mt-1">
              1) Pick a username. 2) Post your recipe + optional photo/video. 3)
              Like, comment, and follow creators. 4) Chill with music. 5) Tap
              Meet up to invite someone to a video chat when they agree.
            </p>
          </div>
        </section>

        <section className="grid gap-8 lg:grid-cols-[1fr_2fr]">
          <div className="rounded-2xl border border-zinc-200/40 bg-white/90 p-6 shadow-xl backdrop-blur-sm dark:border-zinc-800/60 dark:bg-zinc-950/80">
            <h2 className="text-xl font-semibold">Your Profile</h2>
            <div className="mt-4 space-y-2">
              <label htmlFor="viewer" className="block text-sm font-medium">
                Username
              </label>
              <input
                id="viewer"
                value={viewer}
                onChange={(event) => setViewer(event.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none ring-orange-300 focus:ring-2 dark:border-zinc-700"
              />
              {profile ? (
                <p className="text-sm text-zinc-600 dark:text-zinc-300">
                  @{profile.username} . {profile.posts} posts .{" "}
                  {profile.followers} followers . {profile.following} following
                </p>
              ) : null}
            </div>

            <h2 className="mt-6 text-xl font-semibold">Music Player</h2>
            <form className="mt-4 space-y-3" onSubmit={handleSetMusic}>
              <input
                value={musicUrlInput}
                onChange={(event) => setMusicUrlInput(event.target.value)}
                placeholder="Paste YouTube URL"
                className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none ring-orange-300 focus:ring-2 dark:border-zinc-700"
              />
              {musicError ? (
                <p className="text-sm text-red-600 dark:text-red-300">
                  {musicError}
                </p>
              ) : null}
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-900"
                >
                  Play
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMusicEmbedUrl("");
                    setMusicError("");
                  }}
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
                >
                  Stop
                </button>
              </div>
            </form>
            {musicEmbedUrl ? (
              <div className="relative mt-4 aspect-video w-full overflow-hidden rounded-xl">
                <iframe
                  title="Foodstagram music player"
                  src={musicEmbedUrl}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            ) : null}

            <h2 className="mt-6 text-xl font-semibold">Tutorial Recorder</h2>
            {!isRecorderSupported ? (
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-300">
                This browser does not support in-app recording.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                <video
                  ref={previewVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-48 w-full rounded-xl bg-black object-cover"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isPreparingRecorder || isRecording}
                    onClick={startRecording}
                    className="rounded-lg bg-red-500 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-600 disabled:opacity-60"
                  >
                    {isPreparingRecorder ? "Preparing..." : "Start Recording"}
                  </button>
                  <button
                    type="button"
                    disabled={!isRecording}
                    onClick={stopRecording}
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
                  >
                    Stop
                  </button>
                </div>
                {recordingError ? (
                  <p className="text-sm text-red-600 dark:text-red-300">
                    {recordingError}
                  </p>
                ) : null}
                {recordedVideoUrl ? (
                  <div className="space-y-2">
                    <video
                      src={recordedVideoUrl}
                      controls
                      className="h-48 w-full rounded-xl bg-black object-cover"
                    >
                      <track
                        kind="captions"
                        src={placeholderCaptionTrack}
                        srcLang="en"
                        label="Auto captions placeholder"
                      />
                    </video>
                    <a
                      href={recordedVideoUrl}
                      download="foodstagram-tutorial.webm"
                      className="inline-block rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-900"
                    >
                      Download Recording
                    </a>
                    <button
                      type="button"
                      onClick={deleteRecording}
                      className="ml-2 inline-block rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-300 dark:hover:bg-red-900/30"
                    >
                      Delete Recording
                    </button>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300">
                      Tip: upload this clip to YouTube, then paste that link
                      below to share it publicly.
                    </p>
                  </div>
                ) : null}
              </div>
            )}

            <h2 className="mt-6 text-xl font-semibold">Post a Recipe</h2>
            <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
              <div>
                <label
                  htmlFor="title"
                  className="mb-1 block text-sm font-medium"
                >
                  Recipe Title
                </label>
                <input
                  id="title"
                  value={formData.title}
                  onChange={(event) =>
                    setFormData((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder="e.g. Homemade Tacos"
                  className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none ring-orange-300 focus:ring-2 dark:border-zinc-700"
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="imageUrl"
                  className="mb-1 block text-sm font-medium"
                >
                  Photo URL (optional)
                </label>
                <input
                  id="imageUrl"
                  value={formData.imageUrl}
                  onChange={(event) =>
                    setFormData((current) => ({
                      ...current,
                      imageUrl: event.target.value,
                    }))
                  }
                  placeholder="https://example.com/food.jpg"
                  className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none ring-orange-300 focus:ring-2 dark:border-zinc-700"
                />
              </div>
              <div>
                <label
                  htmlFor="videoUrl"
                  className="mb-1 block text-sm font-medium"
                >
                  Tutorial Video URL (YouTube)
                </label>
                <input
                  id="videoUrl"
                  value={formData.videoUrl}
                  onChange={(event) =>
                    setFormData((current) => ({
                      ...current,
                      videoUrl: event.target.value,
                    }))
                  }
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none ring-orange-300 focus:ring-2 dark:border-zinc-700"
                />
              </div>
              <div>
                <label
                  htmlFor="ingredients"
                  className="mb-1 block text-sm font-medium"
                >
                  Ingredients
                </label>
                <textarea
                  id="ingredients"
                  rows={4}
                  value={formData.ingredientsText}
                  onChange={(event) =>
                    setFormData((current) => ({
                      ...current,
                      ingredientsText: event.target.value,
                    }))
                  }
                  placeholder="List each ingredient on a new line"
                  className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none ring-orange-300 focus:ring-2 dark:border-zinc-700"
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="instructions"
                  className="mb-1 block text-sm font-medium"
                >
                  Instructions
                </label>
                <textarea
                  id="instructions"
                  rows={5}
                  value={formData.instructions}
                  onChange={(event) =>
                    setFormData((current) => ({
                      ...current,
                      instructions: event.target.value,
                    }))
                  }
                  placeholder="Describe each cooking step"
                  className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none ring-orange-300 focus:ring-2 dark:border-zinc-700"
                  required
                />
              </div>
              {errorMessage ? (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-200">
                  {errorMessage}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-lg bg-orange-500 px-4 py-2 font-semibold text-white transition hover:bg-orange-600"
              >
                {isSubmitting ? "Posting..." : "Post Recipe"}
              </button>
            </form>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {isLoading ? (
              <p className="text-sm text-zinc-100">Loading recipes...</p>
            ) : null}
            {!isLoading && recipes.length === 0 ? (
              <p className="text-sm text-zinc-100">
                No recipes yet. Be the first to post.
              </p>
            ) : null}
            {recipes.map((recipe) => (
              <article
                key={`${recipe.id}-${recipe.createdAt}`}
                className="rounded-2xl border border-zinc-200/40 bg-white/92 p-5 shadow-xl backdrop-blur-sm dark:border-zinc-800/60 dark:bg-zinc-950/85"
              >
                <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                  <h3 className="text-lg font-semibold">{recipe.title}</h3>
                </div>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                  By {recipe.author} .{" "}
                  {new Date(recipe.createdAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
                {recipe.imageUrl && !brokenImages[recipe.id] ? (
                  <div className="relative mt-3 h-52 w-full overflow-hidden rounded-xl">
                    <Image
                      src={recipe.imageUrl}
                      alt={`${recipe.title} by ${recipe.author}`}
                      fill
                      className="object-cover"
                      onError={() =>
                        setBrokenImages((current) => ({
                          ...current,
                          [recipe.id]: true,
                        }))
                      }
                    />
                  </div>
                ) : recipe.imageUrl ? (
                  <div className="mt-3 flex h-52 w-full items-center justify-center rounded-xl bg-zinc-100 text-sm text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
                    Image unavailable for this post
                  </div>
                ) : null}
                {recipe.videoUrl
                  ? (() => {
                      const tutorialEmbedUrl = getYoutubeEmbedUrl(
                        recipe.videoUrl,
                      );
                      if (!tutorialEmbedUrl) {
                        return (
                          <p className="mt-3 text-sm text-zinc-500">
                            Video URL is not supported.
                          </p>
                        );
                      }

                      return (
                        <div className="relative mt-3 aspect-video w-full overflow-hidden rounded-xl bg-black">
                          <iframe
                            title={`Video tutorial for ${recipe.title}`}
                            src={tutorialEmbedUrl}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="h-full w-full"
                          />
                        </div>
                      );
                    })()
                  : null}

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(recipe.id)}
                    className="rounded-full border border-zinc-300 px-3 py-1 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
                  >
                    {recipe.likedByViewer ? "Unlike" : "Like"} (
                    {recipe.likes.length})
                  </button>
                  {recipe.author !== viewer.trim() ? (
                    <button
                      type="button"
                      onClick={() => handleToggleFollow(recipe.author)}
                      className="rounded-full border border-zinc-300 px-3 py-1 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
                    >
                      {recipe.authorFollowedByViewer ? "Following" : "Follow"}
                    </button>
                  ) : null}
                </div>

                <h4 className="mt-4 text-sm font-semibold uppercase tracking-wide text-zinc-500">
                  Ingredients
                </h4>
                <ul className="mt-2 list-inside list-disc space-y-1 text-sm">
                  {recipe.ingredients.map((ingredient) => (
                    <li key={ingredient}>{ingredient}</li>
                  ))}
                </ul>

                <h4 className="mt-4 text-sm font-semibold uppercase tracking-wide text-zinc-500">
                  Instructions
                </h4>
                <p className="mt-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                  {recipe.instructions}
                </p>

                <h4 className="mt-4 text-sm font-semibold uppercase tracking-wide text-zinc-500">
                  Comments
                </h4>
                <div className="mt-2 space-y-2">
                  {recipe.comments.length === 0 ? (
                    <p className="text-sm text-zinc-500">No comments yet.</p>
                  ) : (
                    recipe.comments.map((comment) => (
                      <p key={comment.id} className="text-sm">
                        <span className="font-semibold">{comment.author}</span>:{" "}
                        {comment.text}
                      </p>
                    ))
                  )}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    value={commentDrafts[recipe.id] ?? ""}
                    onChange={(event) =>
                      setCommentDrafts((current) => ({
                        ...current,
                        [recipe.id]: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none ring-orange-300 focus:ring-2 dark:border-zinc-700"
                    placeholder="Write a comment..."
                  />
                  <button
                    type="button"
                    onClick={() => handleAddComment(recipe.id)}
                    className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-900"
                  >
                    Send
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {meetupOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
                Meet up
              </h2>
              <button
                type="button"
                onClick={() => setMeetupOpen(false)}
                className="rounded-lg px-3 py-1 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Close
              </button>
            </div>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Send a video chat invite to another Foodstagram username. They
              must accept before the room opens (camera + mic permission
              required).
            </p>

            <div className="mt-4 space-y-2">
              <label
                htmlFor="meetup-to"
                className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
              >
                Invite username
              </label>
              <input
                id="meetup-to"
                value={meetupTarget}
                onChange={(event) => setMeetupTarget(event.target.value)}
                placeholder="Their username"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 outline-none ring-orange-300 focus:ring-2 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <button
                type="button"
                disabled={meetupBusy}
                onClick={() => void sendMeetupInvite()}
                className="w-full rounded-lg bg-orange-500 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
              >
                {meetupBusy ? "Sending…" : "Send video invite"}
              </button>
            </div>

            {meetupNotice ? (
              <p className="mt-3 rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                {meetupNotice}
              </p>
            ) : null}

            <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-zinc-500">
              Invites for you
            </h3>
            <ul className="mt-2 space-y-2">
              {meetupIncoming.length === 0 ? (
                <li className="text-sm text-zinc-500">No pending invites.</li>
              ) : (
                meetupIncoming.map((inv) => (
                  <li
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-700"
                  >
                    <span>
                      From <strong>{inv.from}</strong>
                    </span>
                    <span className="flex gap-2">
                      <button
                        type="button"
                        disabled={meetupBusy}
                        onClick={() => void respondMeetupInvite(inv.id, true)}
                        className="rounded-lg bg-green-600 px-3 py-1 text-xs font-semibold text-white hover:bg-green-700"
                      >
                        Accept &amp; join
                      </button>
                      <button
                        type="button"
                        disabled={meetupBusy}
                        onClick={() => void respondMeetupInvite(inv.id, false)}
                        className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-semibold dark:border-zinc-600"
                      >
                        Decline
                      </button>
                    </span>
                  </li>
                ))
              )}
            </ul>

            <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-zinc-500">
              Your sent invites
            </h3>
            <ul className="mt-2 space-y-1 text-sm text-zinc-600 dark:text-zinc-400">
              {meetupOutgoing.length === 0 ? (
                <li>No pending invites you sent.</li>
              ) : (
                meetupOutgoing.map((inv) => (
                  <li key={inv.id}>
                    Waiting for <strong>{inv.to}</strong> to accept…
                  </li>
                ))
              )}
            </ul>

            <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-zinc-500">
              Ready to join
            </h3>
            <ul className="mt-2 space-y-2">
              {meetupAccepted.length === 0 ? (
                <li className="text-sm text-zinc-500">
                  No active video rooms.
                </li>
              ) : (
                meetupAccepted.map((inv) => (
                  <li
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm dark:border-green-800 dark:bg-green-950/40"
                  >
                    <span>
                      With{" "}
                      <strong>
                        {inv.from === (viewer.trim() || "ChefGuest")
                          ? inv.to
                          : inv.from}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        router.push(
                          `/meetup/${encodeURIComponent(inv.id)}?u=${encodeURIComponent(viewer.trim() || "ChefGuest")}`,
                        )
                      }
                      className="rounded-lg bg-green-600 px-3 py-1 text-xs font-semibold text-white hover:bg-green-700"
                    >
                      Open video room
                    </button>
                  </li>
                ))
              )}
            </ul>

            <p className="mt-4 text-xs text-zinc-500">
              After they accept, both of you open the video room. If you sent
              the invite, keep this tab open — when they accept, open the link
              from your notification or run both browsers on the same server.
            </p>
          </div>
        </div>
      ) : null}
    </main>
  );
}
