'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ConfirmDelete from '@/app/confirm';
import Face from '@/app/face';
import { useWords } from '@/app/language';
import Level from '@/app/level';
import { PointActions } from '@/app/point-actions';
import Redo from '@/app/redo';
import Say from '@/app/say';
import { api } from '@/lib/api';
import { MIN_WORDS } from '@/lib/score';
import { INTRO } from '@/lib/situations';
import type { Level as LevelName, TalkView } from '@/lib/types';

export default function ReportView({ talk, level }: { talk: TalkView; level: LevelName | null }) {
  const router = useRouter();
  const w = useWords();
  const r = talk.report!;
  const { score, previousScore, partner } = talk;
  const intro = talk.situation === INTRO;
  const change = score !== null && previousScore !== null ? score - previousScore : null;
  const pointOf = (name: string) => talk.points.find((p) => p.name === name);

  const remove = async () => {
    await api(`/talks/${talk.id}`, undefined, 'DELETE');
    router.push('/progress');
    router.refresh();
  };

  return (
    <main className="page">
      <section className={`scene verdict ${partner.color}`}>
        <div className="pitch">
          <h1 className="long">{r.verdict}</h1>
          <p className="hint">{r.summary}</p>
          <p>{w.report.share(talk.words, Math.round(talk.share * 100))}</p>
        </div>
        <div className="figure">
          <Face name={partner.face} mood={score === null ? 0.5 : 0.45 + score / 180} />
        </div>
      </section>

      {score !== null ? (
        <section className="result">
          <Level score={score} />
          <div>
            {change !== null && (
              <p>
                <strong>
                  {change === 0 ? w.report.same : w.report.since(w.score.change(change))}
                </strong>
              </p>
            )}
            {level && <p>{intro ? w.report.startingPoint(level) : w.report.speaksAt(level)}</p>}
            {intro && (
              <Link className="button primary" href="/">
                {w.common.chooseWho}
              </Link>
            )}
          </div>
        </section>
      ) : (
        <section className="blank">
          <h2>{w.report.tooShort}</h2>
          <p>
            {w.report.atLeast(MIN_WORDS)} {intro ? w.report.callForLevel : w.report.stillReviewed}
          </p>
          {intro && (
            <Link className="button primary" href="/">
              {w.report.callAlexAgain}
            </Link>
          )}
        </section>
      )}

      <section>
        <h2>{w.report.corrections}</h2>
        {r.corrections.length ? (
          <ul className="redos">
            {r.corrections.map((c, i) => (
              <li key={i}>
                <Redo before={c.said} after={c.better}>
                  {c.why}
                </Redo>
              </li>
            ))}
          </ul>
        ) : (
          <p>{w.report.noCorrection}</p>
        )}
      </section>

      <div className="two">
        <section>
          <h2>{w.report.strengths}</h2>
          <ul className="plain">
            {r.mastered.map((name) => (
              <li key={name}>
                <h3>{w.report.sorted(name)}</h3>
                <p>{w.report.sortedWhy}</p>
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
          {!r.strengths.length && !r.mastered.length && <p>{w.report.noStrength}</p>}
        </section>
        <section>
          <h2>{w.report.weakPoints}</h2>
          <ul className="plain">
            {r.weakPoints.map((p) => {
              const point = pointOf(p.name);
              return (
                <li key={p.name}>
                  <h3>{p.name}</h3>
                  <p>{p.detail}</p>
                  {point && <PointActions point={point} />}
                </li>
              );
            })}
          </ul>
          {!r.weakPoints.length && (
            <p>{score === null ? w.report.noPointShort : w.report.noPoint}</p>
          )}
        </section>
      </div>

      {score !== null && (
        <section>
          <h2>{w.report.scoreDetail}</h2>
          <ul className="criteria">
            {r.criteria.map((c) => (
              <li key={c.key}>
                <div>
                  <h3>{w.criteria[c.key]}</h3>
                  <span>{c.score === null ? w.report.notJudged : w.score.outOf(c.score, 10)}</span>
                </div>
                <span className="bar" aria-hidden="true">
                  <i style={{ width: `${(c.score ?? 0) * 10}%` }} />
                </span>
                <p>{c.detail}</p>
              </li>
            ))}
          </ul>
          <p className="soft">{w.report.accent}</p>
        </section>
      )}

      {r.phrases.length > 0 && (
        <section>
          <h2>{w.report.phrases}</h2>
          <dl className="words">
            {r.phrases.map((e) => (
              <div key={e.text}>
                <dt>
                  <span lang="en">{e.text}</span> <Say text={e.text} />
                </dt>
                <dd>
                  {e.meaning}
                  <span className="soft" lang="en">
                    {e.example}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <details className="transcript">
        <summary>{w.report.transcript}</summary>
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
