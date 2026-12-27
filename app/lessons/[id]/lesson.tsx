'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Face from '@/app/face';
import { useWords } from '@/app/language';
import Icon from '@/app/pictogram';
import Redo from '@/app/redo';
import Say from '@/app/say';
import Split from '@/app/split';
import Working from '@/app/working';
import { api } from '@/lib/api';
import type { LessonView } from '@/lib/types';
import { explain } from '@/lib/words';
import Exercises from './exercises';

/** Each idea is presented by someone. */
const guests = [
  { face: 'maya', color: 'sun' },
  { face: 'sam', color: 'mint' },
  { face: 'olivia', color: 'lilac' },
] as const;

export default function LessonPage({ initial }: { initial: LessonView }) {
  const [lesson, setLesson] = useState(initial);
  const w = useWords();
  const [practising, setPractising] = useState(false);
  const [error, setError] = useState('');
  const { id, status, content } = lesson;
  const refresh = useCallback(
    async () => setLesson(await api<LessonView>(`/lessons/${id}`, undefined, 'GET')),
    [id],
  );

  useEffect(() => {
    if (status !== 'writing') return;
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

  const retry = () =>
    api(`/lessons/${id}/retry`)
      .then(refresh)
      .then(
        () => setError(''),
        (e) => setError(e.message),
      );

  if (!content) {
    return (
      <main className="page">
        {status === 'writing' ? (
          <Working
            face="alex"
            color="sky"
            title={w.lesson.writing}
            text={w.lesson.writingLead(w.points[lesson.point])}
          />
        ) : (
          <section className="blank">
            <h1>{w.lesson.failed}</h1>
            <p className="error">{lesson.error && explain(w, lesson.error)}</p>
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

  if (practising)
    return (
      <Exercises
        lesson={lesson}
        onLeave={() => {
          setPractising(false);
          void refresh().catch(() => {});
          scrollTo(0, 0);
        }}
      />
    );

  const last = lesson.attempts.at(-1);
  const play = (
    <>
      <button
        type="button"
        className="go"
        onClick={() => {
          setPractising(true);
          scrollTo(0, 0);
        }}
      >
        {last ? w.lesson.playAgain : w.lesson.yourTurn}
      </button>
      <span className="soft">
        {last
          ? w.lesson.lastTime(last.good, last.total)
          : w.lesson.questions(content.exercises.length)}
      </span>
    </>
  );
  return (
    <main className="page">
      <Split color="sky" stage={<Face name="alex" />}>
        <Link href="/lessons" className="back">
          <Icon name="back" />
          {w.lesson.all}
        </Link>
        <h1>{content.title}</h1>
        <p className="lead">{content.goal}</p>
        {last && <div className="actions">{play}</div>}
      </Split>

      {lesson.fixes.length > 0 && (
        <section>
          <h2>{w.lesson.yours}</h2>
          <ul className="redos">
            {lesson.fixes.map((f) => (
              <li key={f.said}>
                <Redo before={f.said} after={f.better}>
                  {f.why}
                </Redo>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="ideas">
        {content.rules.map((rule, i) => {
          const guest = guests[i % guests.length];
          return (
            <section key={i} className={`idea ${guest.color}`}>
              <div>
                <h2>{rule.title}</h2>
                <p>{rule.text}</p>
              </div>
              <ul>
                {rule.examples.map((e, n) => (
                  <li key={n}>
                    <p>
                      <strong lang="en">{e.text}</strong>
                      <Say text={e.text} />
                    </p>
                    <span>{e.meaning}</span>
                  </li>
                ))}
              </ul>
              <span className="peek">
                <Face name={guest.face} still />
              </span>
            </section>
          );
        })}
      </div>

      <section>
        <h2>{w.lesson.trap}</h2>
        <Redo before={content.trap.wrong} after={content.trap.right}>
          {content.trap.why}
        </Redo>
      </section>

      <div className="actions">{play}</div>
    </main>
  );
}
