import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type MeetupInvite = {
  id: string;
  from: string;
  to: string;
  status: "pending" | "accepted" | "declined";
  createdAt: string;
};

export type MeetupSignal = {
  id: string;
  roomId: string;
  from: string;
  type: "offer" | "answer" | "ice";
  payload: unknown;
  createdAt: string;
};

type MeetupData = {
  invites: MeetupInvite[];
  signals: MeetupSignal[];
};

const dataDir = path.join(process.cwd(), "data");
const meetupFile = path.join(dataDir, "meetup.json");

const emptyData: MeetupData = { invites: [], signals: [] };

function sanitizeName(value: string): string {
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 2) {
    throw new Error("Username must be at least 2 characters.");
  }
  return name;
}

async function ensureMeetupFile() {
  await mkdir(dataDir, { recursive: true });
  try {
    await readFile(meetupFile, "utf-8");
  } catch {
    await writeFile(meetupFile, JSON.stringify(emptyData, null, 2), "utf-8");
  }
}

async function readData(): Promise<MeetupData> {
  await ensureMeetupFile();
  const raw = await readFile(meetupFile, "utf-8");
  return JSON.parse(raw) as MeetupData;
}

async function saveData(data: MeetupData) {
  await writeFile(meetupFile, JSON.stringify(data, null, 2), "utf-8");
}

export async function createInvite(fromRaw: string, toRaw: string) {
  const from = sanitizeName(fromRaw);
  const to = sanitizeName(toRaw);
  if (from === to) {
    throw new Error("You cannot invite yourself.");
  }

  const data = await readData();
  const pending = data.invites.find(
    (i) => i.from === from && i.to === to && i.status === "pending",
  );
  if (pending) {
    return pending;
  }

  const invite: MeetupInvite = {
    id: randomUUID(),
    from,
    to,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  data.invites.unshift(invite);
  await saveData(data);
  return invite;
}

export async function listInvitesForUser(usernameRaw: string) {
  const user = sanitizeName(usernameRaw);
  const data = await readData();
  const incoming = data.invites.filter(
    (i) => i.to === user && i.status === "pending",
  );
  const outgoing = data.invites.filter(
    (i) => i.from === user && i.status === "pending",
  );
  const accepted = data.invites.filter(
    (i) => (i.from === user || i.to === user) && i.status === "accepted",
  );
  return { incoming, outgoing, accepted };
}

export async function respondInvite(
  inviteId: string,
  usernameRaw: string,
  accept: boolean,
) {
  const user = sanitizeName(usernameRaw);
  const data = await readData();
  const invite = data.invites.find((i) => i.id === inviteId);
  if (!invite) {
    throw new Error("Invite not found.");
  }
  if (invite.to !== user) {
    throw new Error("Only the invited person can respond.");
  }
  if (invite.status !== "pending") {
    throw new Error("This invite is no longer pending.");
  }

  invite.status = accept ? "accepted" : "declined";
  if (accept) {
    data.signals = data.signals.filter((s) => s.roomId !== invite.id);
  }
  await saveData(data);
  return invite;
}

export async function getInvite(inviteId: string) {
  const data = await readData();
  return data.invites.find((i) => i.id === inviteId) ?? null;
}

export async function assertRoomMember(roomId: string, usernameRaw: string) {
  const user = sanitizeName(usernameRaw);
  const invite = await getInvite(roomId);
  if (!invite || invite.status !== "accepted") {
    throw new Error("Room not active.");
  }
  if (invite.from !== user && invite.to !== user) {
    throw new Error("You are not part of this meetup.");
  }
  return { invite, user };
}

export async function postSignal(
  roomId: string,
  fromRaw: string,
  type: MeetupSignal["type"],
  payload: unknown,
) {
  await assertRoomMember(roomId, fromRaw);
  const from = sanitizeName(fromRaw);
  const data = await readData();
  const signal: MeetupSignal = {
    id: randomUUID(),
    roomId,
    from,
    type,
    payload,
    createdAt: new Date().toISOString(),
  };
  data.signals.push(signal);
  await saveData(data);
  return signal;
}

export async function getSignalsAfter(
  roomId: string,
  usernameRaw: string,
  afterId: string | null,
) {
  await assertRoomMember(roomId, usernameRaw);
  const data = await readData();
  const roomSignals = data.signals.filter((s) => s.roomId === roomId);
  if (!afterId) {
    return roomSignals;
  }
  const idx = roomSignals.findIndex((s) => s.id === afterId);
  if (idx === -1) {
    return [];
  }
  return roomSignals.slice(idx + 1);
}
