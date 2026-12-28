'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useWords } from '@/app/language';
import { api, Refused } from '@/lib/api';
import { type Turn, timer } from '@/lib/pace';
import type { Words } from '@/lib/words';

/** "retrying": the line dropped during the call, and the page is calling back by itself. */
export type VoiceState = 'idle' | 'connecting' | 'live' | 'retrying';

/** Kept while the line is being repaired: a phone would not give them back without a tap. */
type Gear = { audio: AudioContext; mic: MediaStream; player: HTMLAudioElement };
export type Meters = { you: AnalyserNode; partner: AnalyserNode | null };

/** Waits before each attempt to call back, in seconds. */
const waits = [0, 2, 4, 8, 15, 20];
/** How often the page and the server check that they are both still there. */
const PULSE = 3000;
/** Without news for that long, the server has hung up (see lib/talks.ts). */
const SILENCE = 42_000;
/** A phone changing networks recovers by itself within a few seconds. */
const HICCUP = 4000;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const until = (target: EventTarget, event: string, ready: () => boolean, atMost: number) =>
  ready()
    ? Promise.resolve()
    : Promise.race([
        sleep(atMost),
        new Promise<void>((r) => target.addEventListener(event, () => r(), { once: true })),
      ]);

function micError(w: Words, e: unknown) {
  const name = (e as DOMException)?.name;
  if (name === 'NotAllowedError') return w.call.micBlocked;
  if (name === 'NotFoundError') return w.call.noMic;
  return (e as Error)?.message || w.call.voiceFailed;
}

/** "timeLeft": when the time is up, a line that closes is the normal end of the call. */
export function useVoice(id: string, timeLeft: () => boolean) {
  const [state, setState] = useState<VoiceState>('idle');
  const w = useWords();
  const [muted, setMutedState] = useState(false);
  const [error, setError] = useState('');
  const gear = useRef<Gear | null>(null);
  const line = useRef<RTCPeerConnection | null>(null);
  const attempt = useRef(0);
  const meters = useRef<Meters | null>(null);
  const me = useRef('');
  /** Times the answers. The voice does not go through the server, so only the page can. */
  const clock = useRef(timer());
  const turns = useRef<Turn[]>([]);
  const mayGoOn = useRef(timeLeft);
  useEffect(() => {
    mayGoOn.current = timeLeft;
  });

  const closeLine = useCallback(() => {
    const pc = line.current;
    line.current = null;
    if (meters.current) meters.current.partner = null;
    if (!pc) return;
    pc.onconnectionstatechange = null;
    pc.close();
  }, []);

  /** Gives the server the answers timed since the last time, and keeps them if it does not get them. */
  const report = useCallback(
    async <T>(action: 'alive' | 'pause') => {
      const sent = turns.current;
      turns.current = [];
      try {
        return await api<T>(`/talks/${id}/${action}`, { from: me.current, turns: sent });
      } catch (e) {
        turns.current = [...sent, ...turns.current];
        throw e;
      }
    },
    [id],
  );

  const release = useCallback(() => {
    attempt.current++;
    closeLine();
    const g = gear.current;
    gear.current = null;
    meters.current = null;
    if (g) {
      for (const t of g.mic.getTracks()) t.stop();
      g.player.srcObject = null;
      void g.audio.close();
    }
    setState('idle');
    setMutedState(false);
  }, [closeLine]);

  /** Ends here, with everything saved. */
  const giveUp = useCallback(
    (why: string) => {
      release();
      void report('pause').catch(() => {});
      setError(why);
    },
    [report, release],
  );

  /** Opens the line with the microphone already in hand. "dropped" is called once if it breaks afterwards. */
  const connect = useCallback(
    async (again: boolean, dropped: () => void) => {
      const { audio, mic, player } = gear.current!;
      const mine = attempt.current;
      const pc = new RTCPeerConnection();
      line.current = pc;
      const current = () => mine === attempt.current && line.current === pc;

      for (const t of mic.getTracks()) pc.addTrack(t, mic);
      const { promise: opened, resolve: open, reject: fail } = Promise.withResolvers<void>();
      opened.catch(() => {});
      let up = false;
      const broken = () => {
        if (!current()) return;
        if (up) dropped();
        else fail(new Error(w.call.lost));
      };
      const channel = pc.createDataChannel('oai-events');
      channel.onopen = () => open();
      channel.onclose = broken;
      // The times of an event count from the opening of its own line.
      const { hear, cut } = timer();
      clock.current = { hear, cut };
      channel.onmessage = ({ data }) => {
        const turn = hear(JSON.parse(data));
        if (turn) turns.current.push(turn);
      };
      pc.ontrack = ({ streams: [stream] }) => {
        if (!current()) return;
        player.srcObject = stream;
        void player.play();
        meters.current!.partner = audio.createAnalyser();
        audio.createMediaStreamSource(stream).connect(meters.current!.partner);
      };
      pc.onconnectionstatechange = async () => {
        if (pc.connectionState === 'disconnected') await sleep(HICCUP);
        if (['disconnected', 'failed'].includes(pc.connectionState)) broken();
      };

      await pc.setLocalDescription(await pc.createOffer());
      await new Promise<void>((r) => {
        if (pc.iceGatheringState === 'complete') return r();
        pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && r();
        setTimeout(r, 2000);
      });
      const { sdp } = await api<{ sdp: string }>(`/talks/${id}/voice`, {
        sdp: pc.localDescription!.sdp,
        from: me.current,
        again,
      });
      if (!current()) return;
      await pc.setRemoteDescription({ type: 'answer', sdp });
      await Promise.race([
        opened,
        sleep(15_000).then(() => {
          throw new Error(w.call.noSound);
        }),
      ]);
      if (!current()) return;
      up = true;
      setState('live');
      let answeredAt = Date.now();
      const pulse = setInterval(() => {
        if (!current()) return clearInterval(pulse);
        // One missing answer proves nothing: the voice does not go through this server.
        report<{ open: boolean }>('alive').then(
          ({ open }) => {
            answeredAt = Date.now();
            if (!open) broken();
          },
          () => Date.now() - answeredAt > SILENCE && broken(),
        );
      }, PULSE);
      await api(`/talks/${id}/cue`, { cue: again ? 'back' : 'greet' });
    },
    [id, report, w],
  );

  /** The line broke: calls back a few times, waiting for the network and for the page to be looked at. */
  const repair = useCallback(async () => {
    closeLine();
    if (!mayGoOn.current()) return giveUp(w.call.cutOff);
    const mine = attempt.current;
    const stopped = () => mine !== attempt.current;
    setState('retrying');
    for (const wait of waits) {
      await sleep(wait * 1000);
      await until(window, 'online', () => navigator.onLine, 60_000);
      await until(document, 'visibilitychange', () => !document.hidden, 10 * 60_000);
      if (stopped()) return;
      try {
        return await connect(true, () => void repair());
      } catch (e) {
        if (stopped()) return;
        closeLine();
        if (e instanceof Refused) return giveUp(e.message);
      }
    }
    giveUp(w.call.lost);
  }, [closeLine, connect, giveUp, w]);

  const start = useCallback(async () => {
    release();
    me.current = crypto.randomUUID();
    const mine = attempt.current;
    const cancelled = () => mine !== attempt.current;
    setState('connecting');
    setError('');
    try {
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (cancelled()) {
        for (const t of mic.getTracks()) t.stop();
        return;
      }
      const audio = new AudioContext();
      // Phones may create it paused.
      void audio.resume();
      gear.current = { audio, mic, player: new Audio() };
      const you = audio.createAnalyser();
      audio.createMediaStreamSource(mic).connect(you);
      meters.current = { you, partner: null };

      // A real phone call, or a locked iPhone, takes the microphone away. Nobody can be heard: better to pause.
      const [track] = mic.getAudioTracks();
      const taken = async () => {
        await sleep(1500);
        if (!cancelled() && (track.muted || track.readyState === 'ended'))
          giveUp(w.call.interrupted);
      };
      track.onmute = taken;
      track.onended = taken;

      await connect(false, () => void repair());
    } catch (e) {
      if (!cancelled()) giveUp(micError(w, e));
    }
  }, [connect, giveUp, release, repair, w]);

  const stop = useCallback(async () => {
    release();
    await report('pause');
  }, [report, release]);

  /** Slips a request to the partner: slow down, help, wait. */
  const ask = useCallback(
    (cue: 'muted' | 'unmuted' | 'slower' | 'words') =>
      void api(`/talks/${id}/cue`, { cue }).catch((e) => setError(e.message)),
    [id],
  );

  const setMuted = useCallback(
    (value: boolean) => {
      for (const t of gear.current?.mic.getAudioTracks() ?? []) t.enabled = !value;
      setMutedState(value);
      clock.current.cut();
      ask(value ? 'muted' : 'unmuted');
    },
    [ask],
  );

  // Leaving the page must free the microphone and stop the session on the server.
  useEffect(() => {
    const leave = () => {
      if (gear.current)
        navigator.sendBeacon(
          `/api/talks/${id}/pause`,
          new Blob([JSON.stringify({ turns: turns.current })], { type: 'application/json' }),
        );
      release();
    };
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, [id, release]);

  return { state, muted, error, setError, meters, start, stop, setMuted, ask };
}
