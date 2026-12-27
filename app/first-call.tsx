'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useWords } from '@/app/language';
import { api } from '@/lib/api';
import { scale } from '@/lib/score';
import { INTRO } from '@/lib/situations';
import { levels } from '@/lib/types';
import Face from './face';
import { place, useAction } from './use-action';

/** Before anything else: a call to get acquainted, which gives the starting level. */
export default function FirstCall({
  name,
  state,
  talkId,
}: {
  name: string;
  state: 'new' | 'open' | 'short';
  talkId: string | null;
}) {
  const router = useRouter();
  const w = useWords();
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState('');
  const { busy, error, go } = useAction();
  const pick = async (level: string) => {
    try {
      await api('/level', { level });
      router.refresh();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  return (
    <section className="scene sky">
      <div className="pitch">
        <h1 className="big">{state === 'short' ? w.firstCall.again : w.firstCall.heading(name)}</h1>
        <p className="hint">{state === 'short' ? w.firstCall.tooShort : w.firstCall.lead}</p>
        {picking ? (
          <div className="pick">
            <p>
              <strong>{w.firstCall.yourLevel}</strong>
            </p>
            <ul>
              {scale
                .filter(([, l]) => levels.some((x) => x === l))
                .map(([, l]) => (
                  <li key={l}>
                    <button type="button" onClick={() => pick(l)}>
                      <strong>{l}</strong>
                      {w.levels[l]}
                    </button>
                  </li>
                ))}
            </ul>
            <button type="button" className="link" onClick={() => setPicking(false)}>
              {w.firstCall.ratherCall}
            </button>
          </div>
        ) : (
          <div className="actions">
            {state === 'open' && talkId ? (
              <Link className="button go" href={`/calls/${talkId}`}>
                {w.firstCall.back}
              </Link>
            ) : (
              <button
                type="button"
                className="go"
                disabled={busy}
                onClick={() => go(() => place({ situation: INTRO }))}
              >
                {busy ? w.common.oneMoment : w.home.call('Alex')}
              </button>
            )}
            <button type="button" className="link" onClick={() => setPicking(true)}>
              {w.firstCall.know}
            </button>
          </div>
        )}
        {(error || problem) && (
          <p className="notice" role="alert">
            {error || problem}
          </p>
        )}
      </div>
      <div className="figure">
        <p className="bubble" lang="en">
          Hi! I’m Alex. Nice to meet you!
        </p>
        <Face name="alex" />
      </div>
    </section>
  );
}
