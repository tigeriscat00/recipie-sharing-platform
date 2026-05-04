import { MeetupRoomClient } from "./MeetupRoomClient";

type PageProps = {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ u?: string }>;
};

export default async function MeetupRoomPage(props: PageProps) {
  const { roomId } = await props.params;
  const { u = "" } = await props.searchParams;
  const username = u.trim() || "ChefGuest";

  return <MeetupRoomClient roomId={roomId} username={username} />;
}
