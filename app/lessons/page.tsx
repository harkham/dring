import Link from 'next/link';
import Face from '@/app/face';
import Icon from '@/app/pictogram';
import { PointActions } from '@/app/point-actions';
import Split from '@/app/split';
import { requireUser } from '@/lib/auth';
import { listPoints } from '@/lib/db';
import { words } from '@/lib/request';
import type { PointState } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const generateMetadata = async () => ({ title: (await words()).lessons.title });

const states: PointState[] = ['learning', 'to_check', 'mastered'];

export default async function Page() {
  const points = listPoints((await requireUser()).id);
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
      {states.map((state) => {
        const list = points.filter((p) => p.state === state);
        if (!list.length) return null;
        return (
          <section key={state}>
            <h2>{w.lessons.states[state]}</h2>
            <ul className={`points ${state}`}>
              {list.map((p) => (
                <li key={p.id} id={`point-${p.id}`}>
                  <div>
                    <h3>{p.name}</h3>
                    {p.latest && state !== 'mastered' && <p>{p.latest}</p>}
                    <p className="soft">
                      {p.seen > 0 && w.lessons.heard(p.seen)}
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
    </main>
  );
}
