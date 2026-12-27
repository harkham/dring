'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useWords } from '@/app/language';
import Working from '@/app/working';
import { api } from '@/lib/api';
import type { Level, TalkView } from '@/lib/types';
import { explain } from '@/lib/words';
import ReplayView from './replay';
import ReportView from './report';
import Room from './room';

export default function Call({ initial, level }: { initial: TalkView; level: Level | null }) {
  const router = useRouter();
  const w = useWords();
  const [talk, setTalk] = useState(initial);
  const [error, setError] = useState('');
  const { id, status } = talk;
  const refresh = useCallback(
    async () => setTalk(await api<TalkView>(`/talks/${id}`, undefined, 'GET')),
    [id],
  );

  useEffect(() => {
    if (status !== 'reporting') return;
    const timer = setInterval(
      () =>
        refresh().then(
          () => setError(''),
          (e) => setError(e.message),
        ),
      1500,
    );
    return () => clearInterval(timer);
  }, [status, refresh]);

  // The report changes the level of the partners, which the server computes.
  useEffect(() => {
    if (status === 'done' && initial.status !== 'done') router.refresh();
  }, [status, initial.status, router]);

  if (status === 'done' && talk.replay) return <ReplayView talk={talk} />;
  if (status === 'done') return <ReportView talk={talk} level={level} />;
  if (status === 'ready') return <Room talk={talk} refresh={refresh} />;

  const retry = () =>
    api(`/talks/${id}/finish`)
      .then(refresh)
      .then(
        () => setError(''),
        (e) => setError(e.message),
      );
  return (
    <main className="page">
      {status === 'reporting' ? (
        <Working
          face={talk.partner.face}
          color={talk.partner.color}
          title={talk.replayOf ? w.report.checkingReplay : w.report.thinking(talk.partner.name)}
          text={talk.replayOf ? w.report.checkingReplayWait : w.report.onItsWay(talk.words)}
        />
      ) : (
        <section className="blank">
          <h1>{w.report.failed}</h1>
          <p className="error">{talk.error && explain(w, talk.error)}</p>
          <p>{w.report.saved}</p>
          <button type="button" className="primary" onClick={retry}>
            {w.common.tryAgain}
          </button>
        </section>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
