"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

type MeetupInvite = {
  id: string;
  from: string;
  to: string;
  status: string;
};

type Signal = {
  id: string;
  from: string;
  type: "offer" | "answer" | "ice";
  payload: unknown;
};

const iceServers: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

type Props = {
  roomId: string;
  username: string;
};

export function MeetupRoomClient({ roomId, username }: Props) {
  const [invite, setInvite] = useState<MeetupInvite | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Connecting…");
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastSignalIdRef = useRef<string | null>(null);
  const isInitiatorRef = useRef(false);
  const processedOfferRef = useRef(false);

  const loadInvite = useCallback(async () => {
    const q = encodeURIComponent(username.trim());
    const response = await fetch(
      `/api/meetup/invite/${encodeURIComponent(roomId)}?user=${q}`,
    );
    const data = (await response.json()) as {
      invite?: MeetupInvite;
      error?: string;
    };
    if (!response.ok) {
      throw new Error(data.error ?? "Could not load room.");
    }
    setInvite(data.invite ?? null);
    return data.invite;
  }, [roomId, username]);

  const postSignal = useCallback(
    async (type: Signal["type"], payload: unknown) => {
      const response = await fetch("/api/meetup/signals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          from: username.trim(),
          type,
          payload,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(data.error ?? "Signal failed.");
      }
    },
    [roomId, username],
  );

  const pollSignals = useCallback(async () => {
    const userQ = encodeURIComponent(username.trim());
    const after = lastSignalIdRef.current
      ? `&afterId=${encodeURIComponent(lastSignalIdRef.current)}`
      : "";
    const response = await fetch(
      `/api/meetup/signals?roomId=${encodeURIComponent(roomId)}&user=${userQ}${after}`,
    );
    const data = (await response.json()) as {
      signals?: Signal[];
      error?: string;
    };
    if (!response.ok) {
      throw new Error(data.error ?? "Poll failed.");
    }
    return data.signals ?? [];
  }, [roomId, username]);

  useEffect(() => {
    let cancelled = false;

    async function setup() {
      try {
        const inv = await loadInvite();
        if (!inv || cancelled) {
          return;
        }

        isInitiatorRef.current = inv.from === username.trim();

        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        if (cancelled) {
          for (const t of stream.getTracks()) {
            t.stop();
          }
          return;
        }
        streamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }

        const pc = new RTCPeerConnection({ iceServers });
        pcRef.current = pc;

        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }

        pc.ontrack = (event) => {
          if (remoteVideoRef.current && event.streams[0]) {
            remoteVideoRef.current.srcObject = event.streams[0];
          }
        };

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            void postSignal("ice", event.candidate.toJSON());
          }
        };

        if (isInitiatorRef.current) {
          setStatus("Waiting for friend to join…");
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await postSignal("offer", offer);
          setStatus("Invite sent. Waiting for answer…");
        } else {
          setStatus("Waiting for video invite…");
        }

        const pollLoop = async () => {
          if (cancelled) {
            return;
          }
          try {
            const batch = await pollSignals();
            if (batch.length > 0) {
              lastSignalIdRef.current = batch[batch.length - 1]?.id ?? null;
            }
            for (const msg of batch) {
              if (msg.from === username.trim()) {
                continue;
              }

              if (msg.type === "offer" && !isInitiatorRef.current) {
                if (processedOfferRef.current) {
                  continue;
                }
                processedOfferRef.current = true;
                const offer = msg.payload as RTCSessionDescriptionInit;
                await pc.setRemoteDescription(new RTCSessionDescription(offer));
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                await postSignal("answer", answer);
                setStatus("Connected (or connecting)…");
              }

              if (msg.type === "answer" && isInitiatorRef.current) {
                const answer = msg.payload as RTCSessionDescriptionInit;
                if (!pc.currentRemoteDescription) {
                  await pc.setRemoteDescription(
                    new RTCSessionDescription(answer),
                  );
                  setStatus("Connected (or connecting)…");
                }
              }

              if (msg.type === "ice") {
                const cand = msg.payload as RTCIceCandidateInit;
                try {
                  await pc.addIceCandidate(new RTCIceCandidate(cand));
                } catch {
                  // ignore late ICE
                }
              }
            }
          } catch {
            setError("Lost connection to signaling.");
          }
          if (!cancelled) {
            setTimeout(pollLoop, 800);
          }
        };

        void pollLoop();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Setup failed.");
        setStatus("");
      }
    }

    void setup();

    return () => {
      cancelled = true;
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      if (streamRef.current) {
        for (const t of streamRef.current.getTracks()) {
          t.stop();
        }
        streamRef.current = null;
      }
    };
  }, [loadInvite, pollSignals, postSignal, username]);

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          Meet up video
        </h1>
        <Link
          href="/foodstagram"
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 dark:border-zinc-600 dark:hover:bg-zinc-800"
        >
          Back to Foodstagram
        </Link>
      </div>

      {invite ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Room with <strong>{invite.from}</strong> and{" "}
          <strong>{invite.to}</strong>. You are <strong>{username}</strong>.
        </p>
      ) : null}

      {status ? (
        <p className="text-sm text-orange-700 dark:text-orange-300">{status}</p>
      ) : null}
      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-200">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-medium text-zinc-600 dark:text-zinc-400">
            You
          </p>
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="aspect-video w-full rounded-xl bg-black object-cover"
          >
            <track
              kind="captions"
              src="data:text/vtt,WEBVTT"
              srcLang="en"
              label="Captions"
            />
          </video>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-zinc-600 dark:text-zinc-400">
            Friend
          </p>
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="aspect-video w-full rounded-xl bg-black object-cover"
          >
            <track
              kind="captions"
              src="data:text/vtt,WEBVTT"
              srcLang="en"
              label="Captions"
            />
          </video>
        </div>
      </div>

      <p className="text-xs text-zinc-500">
        Video works best on the same Wi‑Fi. Different networks may need a TURN
        server (not included in this demo).
      </p>
    </main>
  );
}
