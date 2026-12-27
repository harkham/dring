'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useWords } from '@/app/language';
import { api } from '@/lib/api';
import type { Words } from '@/lib/words';

export type VoiceState = 'idle' | 'connecting' | 'live';

type Session = {
  pc: RTCPeerConnection;
  audio: AudioContext;
  mic: MediaStream;
  player: HTMLAudioElement;
};
export type Meters = { you: AnalyserNode; partner: AnalyserNode | null };

function micError(w: Words, e: unknown) {
  const name = (e as DOMException)?.name;
  if (name === 'NotAllowedError') return w.call.micBlocked;
  if (name === 'NotFoundError') return w.call.noMic;
  return (e as Error)?.message || w.call.voiceFailed;
}

export function useVoice(id: string) {
  const [state, setState] = useState<VoiceState>('idle');
  const w = useWords();
  const [muted, setMutedState] = useState(false);
  const [error, setError] = useState('');
  const session = useRef<Session | null>(null);
  const attempt = useRef(0);
  const meters = useRef<Meters | null>(null);

  const release = useCallback(() => {
    attempt.current++;
    const s = session.current;
    session.current = null;
    meters.current = null;
    if (s) {
      s.pc.onconnectionstatechange = null;
      s.pc.close();
      for (const t of s.mic.getTracks()) t.stop();
      s.player.srcObject = null;
      void s.audio.close();
    }
    setState('idle');
    setMutedState(false);
  }, []);

  const start = useCallback(async () => {
    release();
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
      const pc = new RTCPeerConnection();
      const player = new Audio();
      session.current = { pc, audio, mic, player };

      const you = audio.createAnalyser();
      audio.createMediaStreamSource(mic).connect(you);
      const m: Meters = (meters.current = { you, partner: null });

      for (const t of mic.getTracks()) pc.addTrack(t, mic);
      const channel = pc.createDataChannel('oai-events');
      const opened = new Promise<void>((r) => (channel.onopen = () => r()));
      channel.onclose = () => {
        if (cancelled()) return;
        release();
        setError(w.call.cutOff);
      };
      pc.ontrack = ({ streams: [stream] }) => {
        player.srcObject = stream;
        void player.play();
        m.partner = audio.createAnalyser();
        audio.createMediaStreamSource(stream).connect(m.partner);
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState !== 'failed' || cancelled()) return;
        release();
        void api(`/talks/${id}/pause`).catch(() => {});
        setError(w.call.lost);
      };

      await pc.setLocalDescription(await pc.createOffer());
      await new Promise<void>((r) => {
        if (pc.iceGatheringState === 'complete') return r();
        pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && r();
        setTimeout(r, 2000);
      });
      const { sdp } = await api<{ sdp: string }>(`/talks/${id}/voice`, {
        sdp: pc.localDescription!.sdp,
      });
      if (cancelled()) return;
      await pc.setRemoteDescription({ type: 'answer', sdp });
      await Promise.race([
        opened,
        new Promise((_, no) => setTimeout(() => no(new Error(w.call.noSound)), 15_000)),
      ]);
      if (cancelled()) return;
      setState('live');
      await api(`/talks/${id}/cue`, { cue: 'greet' });
    } catch (e) {
      if (cancelled()) return;
      release();
      void api(`/talks/${id}/pause`).catch(() => {});
      setError(micError(w, e));
    }
  }, [id, release, w]);

  const stop = useCallback(async () => {
    release();
    await api(`/talks/${id}/pause`);
  }, [id, release]);

  /** Slips a request to the partner: slow down, help, wait. */
  const ask = useCallback(
    (cue: 'muted' | 'unmuted' | 'slower' | 'words') =>
      void api(`/talks/${id}/cue`, { cue }).catch((e) => setError(e.message)),
    [id],
  );

  const setMuted = useCallback(
    (value: boolean) => {
      for (const t of session.current?.mic.getAudioTracks() ?? []) t.enabled = !value;
      setMutedState(value);
      ask(value ? 'muted' : 'unmuted');
    },
    [ask],
  );

  // Leaving the page must free the microphone and stop the session on the server.
  useEffect(() => {
    const leave = () => {
      if (session.current) navigator.sendBeacon(`/api/talks/${id}/pause`);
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
