'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ConfirmDelete from '@/app/confirm';
import Face from '@/app/face';
import { useWords } from '@/app/language';
import Level, { Badge } from '@/app/level';
import Icon from '@/app/pictogram';
import { PointActions } from '@/app/point-actions';
import Redo from '@/app/redo';
import Say from '@/app/say';
import Split from '@/app/split';
import { place, useAction } from '@/app/use-action';
import { api } from '@/lib/api';
import { isHabit } from '@/lib/points';
import { MIN_WORDS } from '@/lib/score';
import { INTRO } from '@/lib/situations';
import type { PointKey } from '@/lib/syllabus';
import type { Level as LevelName, TalkView } from '@/lib/types';

/** The most useful corrections come first; the others are one tap away. */
const FIRST = 4;

export default function ReportView({ talk, level }: { talk: TalkView; level: LevelName | null }) {
  const router = useRouter();
  const w = useWords();
  const [all, setAll] = useState(false);
  const { busy, error, go } = useAction();
  const r = talk.report!;
  const { score, previousScore, partner } = talk;
  const intro = talk.situation === INTRO;
  const change = score !== null && previousScore !== null ? score - previousScore : null;
  const pointOf = (key?: PointKey) => talk.points.find((p) => p.key === key);
  const habit = ({ key }: { key: PointKey }) => isHabit(pointOf(key) ?? { times: 0 });
  const habits = r.weakPoints.filter(habit);
  const noticed = r.weakPoints.filter((p) => !habit(p));
  const sorted = r.used.filter(habit);
  const fine = r.used.filter((u) => !sorted.includes(u));

  const story = r.story ?? [];
  const [memory, setMemory] = useState(r.memory ?? []);
  const forget = async (text: string) => {
    setMemory(memory.filter((m) => m !== text));
    // Shown again if the server did not hear it.
    await api(`/talks/${talk.id}/forget`, { text }).catch(() => setMemory(memory));
  };

  const remove = async () => {
    await api(`/talks/${talk.id}`, undefined, 'DELETE');
    router.push('/progress');
    router.refresh();
  };

  return (
    <main className="page">
      <Split
        color={partner.color}
        stage={
          <>
            {score !== null && <Badge score={score} />}
            <Face name={partner.face} mood={score === null ? 0.5 : 0.45 + score / 180} />
          </>
        }
      >
        <h1>{r.verdict}</h1>
        <p className="lead">{r.summary}</p>
        {score !== null ? (
          <>
            <Level score={score} />
            <p>
              {change !== null && (
                <strong>
                  {change === 0 ? w.report.same : w.report.since(w.score.change(change))}{' '}
                </strong>
              )}
              {level && (intro ? w.report.startingPoint(level) : w.report.speaksAt(level))}
            </p>
          </>
        ) : (
          <div className="level">
            <h2>{w.report.tooShort}</h2>
            <p>
              {w.report.atLeast(MIN_WORDS)} {intro ? w.report.callForLevel : w.report.stillReviewed}
            </p>
          </div>
        )}
        {intro && (
          <Link className="button go" href="/">
            <Icon name="phone" />
            {score === null ? w.report.callAlexAgain : w.common.callSomeone}
          </Link>
        )}
      </Split>

      {story.length > 0 && (
        <section>
          <h2>
            {w.report.story}, {w.score.outOf(story.filter((s) => s.ok).length, story.length)}
          </h2>
          <ul className="placed">
            {story.map((s) => (
              <li key={s.question} className={s.ok ? 'ok' : undefined}>
                <Icon name={s.ok ? 'check' : 'again'} />
                <div>
                  <p className="better" lang="en">
                    {s.question}
                  </p>
                  <p>{s.detail}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="soft after">{w.report.storyWhy}</p>
        </section>
      )}

      <section>
        <h2>{w.report.corrections}</h2>
        {r.corrections.length ? (
          <>
            <ul className="redos">
              {(all ? r.corrections : r.corrections.slice(0, FIRST)).map((c, i) => (
                <li key={i}>
                  <Redo before={c.said} after={c.better}>
                    {c.why}
                    {pointOf(c.point) && (
                      <Link className="to-point" href={`/lessons/points/${pointOf(c.point)!.id}`}>
                        {w.points[c.point!]}
                      </Link>
                    )}
                  </Redo>
                </li>
              ))}
            </ul>
            {!all && r.corrections.length > FIRST && (
              <button type="button" className="tonal more" onClick={() => setAll(true)}>
                {w.report.moreCorrections(r.corrections.length - FIRST)}
              </button>
            )}
          </>
        ) : (
          <p>{w.report.noCorrection}</p>
        )}
        {r.corrections.length > 0 && talk.mode === 'talk' && (
          <div className={`band ${partner.color}`}>
            <span className="avatar">
              <Face name={partner.face} still />
            </span>
            <span>{w.report.replayWhy}</span>
            <button
              type="button"
              className="go"
              disabled={busy}
              onClick={() => go(() => place({ replayOf: talk.id }))}
            >
              <Icon name="phone" />
              {busy ? w.common.oneMoment : w.report.replay}
            </button>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </div>
        )}
      </section>

      <div className="two">
        <section>
          <h2>{w.report.strengths}</h2>
          <ul className="plain">
            {sorted.map((u) => (
              <li key={u.key}>
                <h3>{w.report.sorted(w.points[u.key])}</h3>
                <p>{w.report.sortedWhy}</p>
                <blockquote lang="en">“{u.quotes[0]}”</blockquote>
              </li>
            ))}
            {r.strengths.map((p, i) => (
              <li key={i}>
                <h3>{p.title}</h3>
                <p>{p.detail}</p>
                {p.quote && <blockquote lang="en">“{p.quote}”</blockquote>}
              </li>
            ))}
          </ul>
          {!r.strengths.length && !r.used.length && <p>{w.report.noStrength}</p>}
          {fine.length > 0 && (
            <>
              <h3 className="apart">{w.report.fine}</h3>
              <ul className="slips ok">
                {fine.map((u) => (
                  <li key={u.key} title={u.quotes[0]}>
                    {w.points[u.key]}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <section>
          <h2>{w.report.weakPoints}</h2>
          <ul className="points">
            {habits.map((p) => {
              const point = pointOf(p.key);
              return (
                <li key={p.key}>
                  <div>
                    <h3>{w.points[p.key]}</h3>
                    <p>{p.detail}</p>
                    {point && <p className="soft">{w.lessons.heard(point.times, point.seen)}</p>}
                  </div>
                  {point && <PointActions point={point} />}
                </li>
              );
            })}
          </ul>
          {!habits.length && <p>{score === null ? w.report.noPointShort : w.report.noPoint}</p>}
          {noticed.length > 0 && (
            <>
              <h3 className="apart">{w.lessons.noticed}</h3>
              <p className="soft">{w.lessons.noticedWhy}</p>
              <ul className="slips">
                {noticed.map((p) => (
                  <li key={p.key}>
                    <Link href={`/lessons/points/${pointOf(p.key)!.id}`}>{w.points[p.key]}</Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      {score !== null && (
        <section>
          <h2>{w.report.scoreDetail}</h2>
          <ul className="criteria">
            {r.criteria.map((c) => (
              <li key={c.key}>
                <details>
                  <summary>
                    <strong>{w.criteria[c.key]}</strong>
                    <span className="bar" aria-hidden="true">
                      <i style={{ width: `${(c.score ?? 0) * 10}%` }} />
                    </span>
                    <span>
                      {c.score === null ? w.report.notJudged : w.score.outOf(c.score, 10)}
                    </span>
                    <Icon name="down" />
                  </summary>
                  <p>{c.detail}</p>
                </details>
              </li>
            ))}
          </ul>
          <p className="soft">{w.report.accent}</p>
        </section>
      )}

      {r.phrases.length > 0 && (
        <section>
          <h2>{w.report.phrases}</h2>
          <ul className="words">
            {r.phrases.map((e) => (
              <li key={e.text}>
                <div>
                  <h3 lang="en">{e.text}</h3>
                  <p>{e.meaning}</p>
                  <p className="soft" lang="en">
                    {e.example}
                  </p>
                </div>
                <Say text={e.text} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {memory.length > 0 && (
        <section>
          <h2>{w.report.remembers(partner.name)}</h2>
          <p className="soft">{w.report.remembersWhy}</p>
          <ul className="memory">
            {memory.map((text) => (
              <li key={text}>
                <p>{text}</p>
                <button
                  type="button"
                  aria-label={w.report.forget(text)}
                  title={w.report.forget(text)}
                  onClick={() => forget(text)}
                >
                  <Icon name="close" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="transcript">
        <summary>
          {w.report.transcript}
          <Icon name="down" />
        </summary>
        <p className="soft">{w.report.share(talk.words, Math.round(talk.share * 100))}</p>
        <div className="chat" lang="en">
          {talk.messages.map((m, i) => (
            <p key={i} className={m.role}>
              <span className="sr">
                {m.role === 'user' ? w.call.you : w.call.them(partner.name)}
              </span>
              {m.text}
            </p>
          ))}
        </div>
      </details>

      <ConfirmDelete label={w.report.remove} question={w.report.removeSure} onConfirm={remove} />
    </main>
  );
}
