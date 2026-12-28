import Link from 'next/link';
import { Record } from '@/app/accuracy';
import Face from '@/app/face';
import FiguresTable from '@/app/figures';
import Level, { Badge } from '@/app/level';
import Icon from '@/app/pictogram';
import { PointActions } from '@/app/point-actions';
import Split from '@/app/split';
import { requireUser } from '@/lib/auth';
import { growthFor, levelOf, listPoints, listTalks, titleOf, weekOf, wonOver } from '@/lib/db';
import { isHabit, toWorkOn } from '@/lib/points';
import { timeZone, words } from '@/lib/request';
import { cefrOf, overallScore } from '@/lib/score';
import { partnerOf } from '@/lib/situations';
import { goalFrom } from '@/lib/syllabus';
import { dateIn } from '@/lib/today';
import { criteria } from '@/lib/types';
import { mondayOf } from '@/lib/week';
import Curve, { type Dot } from './curve';
import RedoIntro from './redo-intro';

export const dynamic = 'force-dynamic';
export const generateMetadata = async () => ({ title: (await words()).progress.title });

/** Sentences shown before and after: enough to feel the change. */
const WON = 4;

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

export default async function Page() {
  const user = await requireUser();
  const w = await words();
  const day = (at: number) =>
    new Date(at).toLocaleDateString(w.locale, { day: 'numeric', month: 'short' });
  const talks = listTalks(user.id);
  const scored = talks
    .map((t) => ({ t, score: overallScore(t.report) }))
    .filter((x) => x.score !== null)
    .reverse();
  const dots: Dot[] = scored.map(({ t, score }) => ({
    id: t.id,
    at: t.createdAt,
    title: `${partnerOf(t.situation).name}, ${titleOf(t, w)}`,
    score: score!,
  }));
  const points = listPoints(user.id);
  const solved = points.filter((p) => isHabit(p) && p.state === 'mastered').length;
  const minutes = Math.round(talks.reduce((n, t) => n + t.spentMs, 0) / 60_000);
  const level = levelOf(user.id);
  const rows = criteria.flatMap((key) => {
    const marks = scored
      .map(({ t }) => t.report!.criteria.find((c) => c.key === key)?.score)
      .filter((n): n is number => n != null)
      .slice(-3);
    return marks.length ? [{ key, now: Math.round(mean(marks) * 10) }] : [];
  });

  if (!dots.length) {
    return (
      <main className="page">
        <Split color="sun" stage={<Face name="maya" />}>
          <h1>{w.progress.empty}</h1>
          <p className="lead">{w.progress.emptyLead}</p>
          <Link className="button go" href="/">
            <Icon name="phone" />
            {w.common.callSomeone}
          </Link>
        </Split>
      </main>
    );
  }

  const zone = await timeZone();
  const week = weekOf(user.id, mondayOf(dateIn(zone, Date.now())), zone);
  // One call can go well or badly: the level is the average of the last three, and so is the starting point.
  const about = (some: Dot[]) => Math.round(mean(some.map((d) => d.score)));
  const score = about(dots.slice(-3));
  const size = Math.min(3, Math.floor(dots.length / 2));
  const gained = size ? about(dots.slice(-size)) - about(dots.slice(0, size)) : 0;
  const cefr = cefrOf(score);
  const goal = goalFrom(cefr, points);
  const next = points.find(toWorkOn);
  const growth = growthFor(user.id);
  const won = wonOver(user.id).slice(0, WON);
  return (
    <main className="page">
      <Split
        color={partnerOf(scored.at(-1)!.t.situation).color}
        stage={
          <>
            <Badge score={score} />
            <Face name={partnerOf(scored.at(-1)!.t.situation).face} />
          </>
        }
      >
        <h1>
          {dots.length === 1
            ? w.progress.startingAt(cefr)
            : gained > 0
              ? w.progress.gained(w.score.change(gained))
              : w.progress.youAreAt(cefr)}
        </h1>
        <p className="lead">{w.progress.spoken(minutes, solved)}</p>
        <Level score={score} />
        {dots.length > 1 && <p className="soft">{w.progress.averaged(Math.min(3, dots.length))}</p>}
        {level && <p>{w.progress.speaksAt(level)}</p>}
        <RedoIntro />
      </Split>
      {next && (
        <section>
          <h2>{w.progress.priority}</h2>
          <div className="habit">
            <div>
              <h3>
                <Link href={`/lessons/points/${next.id}`}>{w.points[next.key]}</Link>
              </h3>
              <p>{next.latest}</p>
              <Record record={next.record} />
            </div>
            <PointActions point={next} />
          </div>
        </section>
      )}
      <Link className="band lilac" href="/week">
        <span className="avatar">
          <Face name="olivia" still />
        </span>
        <span>
          <strong>{w.week.title}</strong>
          {week.calls
            ? `${w.week.minutes(week.minutes)}, ${w.week.calls(week.calls)}.`
            : `${w.week.nothing}.`}
        </span>
        <span className="button go">{w.week.see}</span>
      </Link>
      {dots.length > 1 && (
        <section>
          <h2>{w.progress.callAfterCall}</h2>
          <Curve dots={dots} />
        </section>
      )}
      {growth && (
        <section>
          <h2>{w.progress.changed}</h2>
          <FiguresTable {...growth} heads={[w.figures.first, w.figures.now]} />
          <p className="soft after">{w.progress.changedWhy}</p>
        </section>
      )}
      {won.length > 0 && (
        <section>
          <h2>{w.progress.won}</h2>
          <ul className="won">
            {won.map(({ key, id, fix, now }) => (
              <li key={key}>
                <Link href={`/lessons/points/${id}`}>{w.points[key]}</Link>
                <p className="said" lang="en">
                  <span className="sr">{w.progress.wonBefore} </span>
                  <del>{fix.said}</del>
                </p>
                <p className="better" lang="en">
                  <span className="sr">{w.progress.wonNow} </span>
                  {now}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>{w.progress.goal(goal.level)}</h2>
        <p className="soft under">{w.progress.goalLead(goal.ok, goal.total)}</p>
        <ul className="goal">
          {goal.steps.map(({ key, id, state }) => (
            <li key={key} className={state}>
              <Icon name={state === 'ok' ? 'check' : state === 'work' ? 'again' : 'ahead'} />
              <span>
                {id ? <Link href={`/lessons/points/${id}`}>{w.points[key]}</Link> : w.points[key]}
                <span className="sr">, {w.progress.steps[state]}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="legend soft">
          {(['work', 'new', 'ok'] as const).map((state) => (
            <span key={state} className={state}>
              {w.progress.steps[state]}
            </span>
          ))}
        </p>
      </section>
      <section>
        <h2>{w.progress.detail}</h2>
        <ul className="criteria">
          {rows.map((r) => (
            <li key={r.key} className="row">
              <strong>{w.criteria[r.key]}</strong>
              <span className="bar" aria-hidden="true">
                <i style={{ width: `${r.now}%` }} />
              </span>
              <span>{w.score.points(r.now)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>{w.progress.calls}</h2>
        <ul className="calls">
          {talks.map((t) => {
            const score = overallScore(t.report);
            const partner = partnerOf(t.situation);
            return (
              <li key={t.id}>
                <Link href={`/calls/${t.id}`}>
                  <span className={`avatar ${partner.color}`}>
                    <Face name={partner.face} still />
                  </span>
                  <span>
                    <strong>{partner.name}</strong>
                    <span className="soft">{titleOf(t, w)}</span>
                  </span>
                  <span>
                    <span className={score === null && !t.replay ? 'soft' : 'points-won'}>
                      {t.replay
                        ? w.report.replayed(
                            t.replay.items.filter((i) => i.ok).length,
                            t.replay.items.length,
                          )
                        : score !== null
                          ? w.score.points(score)
                          : t.status === 'ready'
                            ? t.spentMs
                              ? w.progress.paused
                              : w.progress.notCalled
                            : t.status === 'reporting'
                              ? w.progress.reporting
                              : t.status === 'done'
                                ? w.progress.tooShort
                                : w.progress.reportFailed}
                    </span>
                    <span className="soft">{day(t.createdAt)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
