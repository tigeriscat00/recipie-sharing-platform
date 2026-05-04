import { getSignalsAfter, postSignal } from "@/lib/meetup-store";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const roomId = searchParams.get("roomId") ?? "";
    const user = searchParams.get("user") ?? "";
    const afterId = searchParams.get("afterId");
    const signals = await getSignalsAfter(
      roomId,
      user,
      afterId && afterId.length > 0 ? afterId : null,
    );
    return Response.json({ signals });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not load signals.";
    return Response.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const signal = await postSignal(
      body.roomId ?? "",
      body.from ?? "",
      body.type as "offer" | "answer" | "ice",
      body.payload,
    );
    return Response.json({ signal }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not send signal.";
    return Response.json({ error: message }, { status: 400 });
  }
}
