'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Face from '@/app/face';
import { useWords } from '@/app/language';
import Icon from '@/app/pictogram';
import Redo from '@/app/redo';
import Say from '@/app/say';
import Split from '@/app/split';
import { api } from '@/lib/api';
import type { Card } from '@/lib/types';

/** Say it out loud, look, be honest. What was not known comes back at the end, until it is. */
export default function Review({ cards }: { cards: Card[] }) {
  const router = useRouter();
  const w = useWords();
  // The page may be refreshed meanwhile: the review keeps the cards it started with.
  const [all] = useState(cards);
  const [queue, setQueue] = useState(all);
  const [missed, setMissed] = useState<number[]>([]);
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const main = useRef<HTMLButtonElement>(null);
  const card = queue[0];
  const known = all.length - new Set([...missed, ...queue.map((c) => c.id)]).size;

  // biome-ignore lint/correctness/useExhaustiveDependencies: each new card and each answer moves the focus
  useEffect(() => main.current?.focus({ preventScroll: true }), [card, shown]);

  const answer = async (right: boolean) => {
    setBusy(true);
    setError('');
    try {
      // Only the first answer counts: the next ones come right after having seen the solution.
      if (!missed.includes(card.id)) await api(`/cards/${card.id}`, { right });
      if (!right && !missed.includes(card.id)) setMissed([...missed, card.id]);
      setQueue(right ? queue.slice(1) : [...queue.slice(1), card]);
      setShown(false);
      if (right && queue.length === 1) router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!card)
    return (
      <main className="page">
        <Split color="mint" stage={<Face name="alex" mood={1} />}>
          <h1>{w.review.done(known, all.length)}</h1>
          <p className="lead">{w.review.comesBack}</p>
          <Link className="button go" href="/">
            <Icon name="phone" />
            {w.common.callSomeone}
          </Link>
        </Split>
      </main>
    );

  return (
    <main className="page exercise">
      <div className="steps">
        <Link href="/" aria-label={w.review.leave} title={w.review.leave}>
          <Icon name="close" />
        </Link>
        <progress
          max={all.length}
          value={all.length - queue.length}
          aria-label={w.lesson.progress}
        />
        <span>{w.score.outOf(all.length - queue.length, all.length)}</span>
      </div>
      <section className="card mint" aria-live="polite">
        <div>
          <h1>{card.kind === 'fix' ? w.review.better : w.review.howToSay}</h1>
          {shown && card.kind === 'fix' ? (
            <Redo before={card.front} after={card.back}>
              {card.note}
            </Redo>
          ) : (
            <p className="sentence" lang={card.kind === 'fix' ? 'en' : undefined}>
              {card.front}
            </p>
          )}
          {!shown ? (
            <p className="soft">{w.review.aloud}</p>
          ) : (
            card.kind === 'phrase' && (
              <div className="redo">
                <p className="better" lang="en">
                  {card.back}
                </p>
                <p className="why" lang="en">
                  {card.note}
                </p>
                <Say text={card.back} />
              </div>
            )
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
        <Face name="alex" mood={shown ? 1 : 0.7} />
      </section>
      <div className="judge">
        {shown ? (
          <>
            <button type="button" className="tonal" disabled={busy} onClick={() => answer(false)}>
              {w.review.notYet}
            </button>
            <button
              type="button"
              className="go"
              ref={main}
              disabled={busy}
              onClick={() => answer(true)}
            >
              {w.review.knew}
            </button>
          </>
        ) : (
          <button type="button" className="go" ref={main} onClick={() => setShown(true)}>
            {w.review.show}
          </button>
        )}
      </div>
    </main>
  );
}
