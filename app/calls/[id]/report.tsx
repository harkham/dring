'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { Accuracy } from '@/app/accuracy';
import ConfirmDelete from '@/app/confirm';
import Face from '@/app/face';
import FiguresTable from '@/app/figures';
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
import type { Fix, Level as LevelName, Report, TalkView } from '@/lib/types';

const FIRST = 4;

/** Sentences put better, the most useful first and the others one tap away. */
function Sentences({
  fixes,
  first,
  children,
}: {
  fixes: Fix[];
  first: number;
  children?: (fix: Fix) => ReactNode;
}) {
  const w = useWords();
  const [all, setAll] = useState(false);
  // The same words said twice are counted twice, but read once.
  const list = fixes.filter(
    (c, i) => fixes.findIndex((o) => o.said === c.said && o.better === c.better) === i,
  );
  return (
    <div className="sentences">
      <ul className="redos">
        {(all ? list : list.slice(0, first)).map((c) => (
          <li key={c.said + c.better}>
            <Redo before={c.said} after={c.better}>
              {c.why}
              {children?.(c)}
            </Redo>
          </li>
        ))}
      </ul>
      {!all && list.length > first && (
        <button type="button" className="tonal more" onClick={() => setAll(true)}>
          {w.report.moreCorrections(list.length - first)}
        </button>
      )}
    </div>
  );
}

export default function ReportView({ talk, level }: { talk: TalkView; level: LevelName | null }) {
  const router = useRouter();
  const w = useWords();
  const { busy, error, go } = useAction();
  const r = talk.report!;
  const { score, previousScore, partner } = talk;
  const intro = talk.situation === INTRO;
  const change = score !== null && previousScore !== null ? score - previousScore : null;
  const pointOf = (key?: PointKey) => talk.points.find((p) => p.key === key);
  const back = ({ key }: { key: PointKey }) => isHabit(pointOf(key) ?? { times: 0 });
  const focus = r.weakPoints.find((p) => p.key === r.focus?.key);
  const others = r.weakPoints.filter((p) => back(p) && p !== focus);
  const rest = r.corrections.filter(
    (c) => c.point !== focus?.key && !others.some((p) => p.key === c.point),
  );
  const sorted = r.used.filter(back);
  const fine = r.used.filter((u) => !sorted.includes(u));

  const habit = (p: Report['weakPoints'][number]) => {
    const point = pointOf(p.key);
    return (
      <div className="habit" key={p.key}>
        <div>
          <h3>
            {point ? (
              <Link href={`/lessons/points/${point.id}`}>{w.points[p.key]}</Link>
            ) : (
              w.points[p.key]
            )}
          </h3>
          <p>{p.detail}</p>
          {p.quotes.length > 0 && <Accuracy times={p.times} right={p.quotes.length} />}
        </div>
        {point && <PointActions point={point} />}
        <Sentences fixes={r.corrections.filter((c) => c.point === p.key)} first={2} />
      </div>
    );
  };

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

      {r.focus && focus && (
        <section>
          <div className={`focus ${partner.color}`}>
            <h2>{w.report.focus}</h2>
            <p>{r.focus.tip}</p>
          </div>
          {habit(focus)}
        </section>
      )}

      {others.length > 0 && (
        <section>
          <h2>{focus ? w.report.alsoBack : w.report.weakPoints}</h2>
          {others.map(habit)}
        </section>
      )}

      <section>
        <h2>{focus || others.length ? w.report.rest : w.report.corrections}</h2>
        {rest.length > 0 ? (
          <Sentences key="rest" fixes={rest} first={FIRST}>
            {(c) =>
              pointOf(c.point) && (
                <Link className="to-point" href={`/lessons/points/${pointOf(c.point)!.id}`}>
                  {w.points[c.point!]}
                </Link>
              )
            }
          </Sentences>
        ) : (
          <p>{r.corrections.length ? w.report.noRest : w.report.noCorrection}</p>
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
            {sorted.map((u) => {
              const solved = pointOf(u.key)?.state === 'mastered';
              return (
                <li key={u.key}>
                  <h3>{(solved ? w.report.sorted : w.report.onItsWayUp)(w.points[u.key])}</h3>
                  <p>{solved ? w.report.sortedWhy : w.report.onItsWayUpWhy}</p>
                  <blockquote lang="en">“{u.quotes[0]}”</blockquote>
                </li>
              );
            })}
            {r.strengths.map((p, i) => (
              <li key={i}>
                <h3>{p.title}</h3>
                <p>{p.detail}</p>
                {p.quote && <blockquote lang="en">“{p.quote}”</blockquote>}
              </li>
            ))}
          </ul>
          {!r.strengths.length && !r.used.length && <p>{w.report.noStrength}</p>}
        </section>
        <div>
          {talk.figures && (
            <section>
              <h2>{w.figures.title}</h2>
              <FiguresTable {...talk.figures} heads={[w.figures.usual, w.figures.thisCall]} />
              <p className="soft after">{w.figures.apart}</p>
            </section>
          )}
          {fine.length > 0 && (
            <section>
              <h2>{w.report.fine}</h2>
              <ul className="slips ok">
                {fine.map((u) => (
                  <li key={u.key} title={u.quotes[0]}>
                    {w.points[u.key]}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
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
