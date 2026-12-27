'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Face from '@/app/face';
import { useWords } from '@/app/language';
import { api } from '@/lib/api';
import { INTRO, PRACTICE } from '@/lib/situations';
import type { TalkView } from '@/lib/types';
import { useVoice } from './use-voice';

const samples = new Float32Array(1024);
function loudness(node: AnalyserNode | null | undefined) {
  if (!node) return 0;
  node.getFloatTimeDomainData(samples);
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.min(1, Math.sqrt(sum / samples.length) * 6);
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const icons = {
  help: 'M7.800 8.600a4.200 4.200 0 1 1 6.300 3.700c-1.500.9-2.100 1.700-2.100 3.200M12 19.500v.1',
  slow: 'M12 6v6l4 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
  mic: 'M12 15a3.500 3.500 0 0 0 3.500-3.500v-5a3.500 3.500 0 0 0-7 0v5A3.500 3.500 0 0 0 12 15ZM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3',
  muted:
    'M12 15a3.500 3.500 0 0 0 3.500-3.500v-5a3.500 3.500 0 0 0-7 0v5A3.500 3.500 0 0 0 12 15ZM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M4 4l16 16',
  text: 'M4 5h16v11H10l-4 4v-4H4ZM8 9h8M8 12h5',
  hang: 'M3 14.500c5-5 13-5 18 0l-2.500 2.800-3.700-1.600v-2.900a10 10 0 0 0-5.600 0v2.900l-3.700 1.600Z',
};
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

export default function Room({ talk, refresh }: { talk: TalkView; refresh: () => Promise<void> }) {
  const { id, messages, partner, situation } = talk;
  const w = useWords();
  const voice = useVoice(id);
  const { meters, start } = voice;
  const [captions, setCaptions] = useState(false);
  const [busy, setBusy] = useState(false);
  const [liveMs, setLiveMs] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const mic = useRef<HTMLButtonElement>(null);
  const live = voice.state === 'live';
  const connecting = voice.state === 'connecting';
  const spoke = messages.some((m) => m.role === 'user');
  const partnerLevel = useCallback(() => loudness(meters.current?.partner), [meters]);

  // "Call" was just clicked: it rings at once, but not when the page is reloaded.
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('ring')) return;
    const ring = setTimeout(() => {
      history.replaceState(null, '', location.pathname);
      if (navigator.userActivation?.hasBeenActive ?? true) void start();
    });
    return () => clearTimeout(ring);
  }, [start]);

  useEffect(() => {
    if (!live) return;
    const t0 = Date.now();
    let heard = 0;
    let frame = 0;
    // The halo of the microphone follows the voice: you can see that you are heard.
    const halo = () => {
      mic.current?.style.setProperty('--level', loudness(meters.current?.you).toFixed(2));
      frame = requestAnimationFrame(halo);
    };
    halo();
    const tick = setInterval(() => setLiveMs(Date.now() - t0), 500);
    // A pause between two words does not mean that the partner has finished.
    const turn = setInterval(() => {
      if (partnerLevel() > 0.05) heard = Date.now();
      setSpeaking(Date.now() - heard < 700);
    }, 80);
    const poll = setInterval(() => refresh().catch(() => {}), 2000);
    return () => {
      cancelAnimationFrame(frame);
      [tick, turn, poll].forEach(clearInterval);
      setLiveMs(0);
      setSpeaking(false);
      refresh().catch(() => {});
    };
  }, [live, refresh, meters, partnerLevel]);

  // A phone that goes to sleep cuts the microphone. The lock is lost whenever the page is hidden.
  useEffect(() => {
    if (!live || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const keep = async () => {
      if (document.visibilityState !== 'visible') return;
      lock = await navigator.wakeLock.request('screen').catch(() => null);
      if (over) void lock?.release();
    };
    void keep();
    document.addEventListener('visibilitychange', keep);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', keep);
      void lock?.release();
    };
  }, [live]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await refresh();
    } catch (e) {
      voice.setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  /** Hanging up leads to the report, unless nothing has been said yet. */
  const hangUp = () =>
    run(async () => {
      await voice.stop();
      const now = await api<TalkView>(`/talks/${id}`, undefined, 'GET');
      if (now.messages.some((m) => m.role === 'user')) await api(`/talks/${id}/finish`);
    });

  const left = talk.minutes * 60_000 - talk.spentMs - liveMs;
  const status = speaking
    ? w.call.speaking(partner.name)
    : voice.muted
      ? w.call.muted
      : left <= 0
        ? w.call.timeUp
        : w.call.yourTurn;
  const invite = connecting
    ? w.call.ringing
    : messages.length
      ? w.call.goOn
      : situation === PRACTICE
        ? w.call.fiveMinutes(talk.title)
        : w.call.waiting(partner.name);

  return (
    <main className={`room ${partner.color}`}>
      <header>
        <div>
          <strong>{partner.name}</strong>
          <span>{talk.title}</span>
        </div>
        <span className="clock" role="timer" aria-label={w.call.timeLeft}>
          {clock(left)}
        </span>
      </header>

      <div className={live && captions ? 'stage with-captions' : 'stage'}>
        <div className="person">
          <div className="status" role="status">
            {live ? (
              <p className="turn">{status}</p>
            ) : (
              <>
                <h1>{invite}</h1>
                <p>{situation === INTRO && !messages.length ? w.call.introTip : w.call.tip}</p>
              </>
            )}
          </div>
          <Face
            name={partner.face}
            mode={live ? (speaking ? 'speaking' : 'listening') : connecting ? 'waiting' : 'idle'}
            level={live ? partnerLevel : undefined}
          />
        </div>
        {live && captions && (
          // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so a keyboard must reach it
          <div className="captions" tabIndex={0} role="log" aria-label={w.call.text}>
            {messages
              .slice(-12)
              .reverse()
              .map((m, i) => (
                <p key={messages.length - i} className={m.role} lang="en">
                  <span className="sr">
                    {m.role === 'user' ? w.call.you : w.call.them(partner.name)}
                  </span>
                  {m.text}
                </p>
              ))}
            {!messages.length && <p className="assistant">{w.call.textLater}</p>}
          </div>
        )}
      </div>

      <footer>
        {voice.error && (
          <p className="notice" role="alert">
            {voice.error}
          </p>
        )}
        {live ? (
          <>
            <div className="controls">
              <button type="button" onClick={() => voice.ask('words')} disabled={voice.muted}>
                <i>
                  <Icon d={icons.help} />
                </i>
                {w.call.help}
              </button>
              <button type="button" onClick={() => voice.ask('slower')} disabled={voice.muted}>
                <i>
                  <Icon d={icons.slow} />
                </i>
                {w.call.slower}
              </button>
              <button
                type="button"
                ref={mic}
                className="mic"
                onClick={() => voice.setMuted(!voice.muted)}
                aria-pressed={voice.muted}
              >
                <i>
                  <Icon d={voice.muted ? icons.muted : icons.mic} />
                </i>
                {voice.muted ? w.call.unmute : w.call.mute}
              </button>
              <button type="button" onClick={() => setCaptions(!captions)} aria-pressed={captions}>
                <i>
                  <Icon d={icons.text} />
                </i>
                {w.call.showText}
              </button>
              <button type="button" className="hang" onClick={hangUp} disabled={busy}>
                <i>
                  <Icon d={icons.hang} />
                </i>
                {w.call.hangUp}
              </button>
            </div>
            <button type="button" className="link" onClick={() => run(voice.stop)} disabled={busy}>
              {w.call.pause}
            </button>
          </>
        ) : (
          <>
            <div className="actions">
              <button
                type="button"
                className="go"
                onClick={voice.start}
                disabled={connecting || busy}
              >
                {connecting
                  ? w.common.oneMoment
                  : messages.length
                    ? w.call.callBack
                    : w.home.call(partner.name)}
              </button>
              {spoke && (
                <button
                  type="button"
                  className="pass"
                  onClick={hangUp}
                  disabled={busy || connecting}
                >
                  {w.call.seeReport}
                </button>
              )}
            </div>
            <Link href="/">{w.call.back}</Link>
          </>
        )}
      </footer>
    </main>
  );
}
