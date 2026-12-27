import Link from 'next/link';
import Face from '@/app/face';
import Icon from '@/app/pictogram';
import { PointActions } from '@/app/point-actions';
import Split from '@/app/split';
import { requireUser } from '@/lib/auth';
import { PER_REVIEW } from '@/lib/cards';
import { dueCards, listPoints } from '@/lib/db';
import { isHabit } from '@/lib/points';
import { words } from '@/lib/request';
import type { PointState } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const generateMetadata = async () => ({ title: (await words()).lessons.title });

/** Slips come apart, and what never caused any trouble has nothing to do here. */
const states = ['learning', 'to_check'] satisfies PointState[];

export default async function Page() {
  const { id } = await requireUser();
  const points = listPoints(id).filter((p) => p.seen);
  const mastered = points.filter((p) => p.state === 'mastered' && isHabit(p));
  const noticed = points.filter((p) => p.state === 'noticed');
  const due = Math.min(dueCards(id).length, PER_REVIEW);
  const w = await words();
  return (
    <main className="page">
      {points.length ? (
        <header>
          <h1>{w.lessons.heading}</h1>
          <p className="lead">{w.lessons.lead}</p>
        </header>
      ) : (
        <Split color="sky" stage={<Face name="alex" />}>
          <h1>{w.lessons.empty}</h1>
          <p className="lead">{w.lessons.emptyLead}</p>
          <Link className="button go" href="/">
            <Icon name="phone" />
            {w.common.callSomeone}
          </Link>
        </Split>
      )}
      {due > 0 && (
        <Link className="band mint" href="/review">
          <span className="avatar">
            <Face name="alex" still />
          </span>
          <span>
            <strong>{w.home.dueCards(due)}</strong>
            {w.review.twoMinutes}
          </span>
          <span className="button go">{w.review.start}</span>
        </Link>
      )}
      {states.map((state) => {
        const list = points.filter((p) => p.state === state);
        if (!list.length) return null;
        return (
          <section key={state}>
            <h2>{w.lessons.states[state]}</h2>
            <ul className="points">
              {list.map((p) => (
                <li key={p.id}>
                  <div>
                    <h3>
                      <Link href={`/lessons/points/${p.id}`}>{w.points[p.key]}</Link>
                    </h3>
                    {p.latest && <p>{p.latest}</p>}
                    <p className="soft">
                      {w.lessons.heard(p.times, p.seen)}
                      {p.lesson?.best != null &&
                        `, ${w.lessons.best(Math.round(p.lesson.best * 100))}`}
                    </p>
                  </div>
                  <PointActions point={p} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {mastered.length > 0 && (
        <section>
          <h2>{w.lessons.states.mastered}</h2>
          <ul className="slips ok">
            {mastered.map((p) => (
              <li key={p.id}>
                <Link href={`/lessons/points/${p.id}`}>{w.points[p.key]}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {noticed.length > 0 && (
        <section>
          <h2>{w.lessons.noticed}</h2>
          <p className="soft under">{w.lessons.noticedWhy}</p>
          <ul className="slips">
            {noticed.map((p) => (
              <li key={p.id}>
                <Link href={`/lessons/points/${p.id}`}>{w.points[p.key]}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
