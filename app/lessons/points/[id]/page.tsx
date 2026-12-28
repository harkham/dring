import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Record } from '@/app/accuracy';
import Face from '@/app/face';
import Icon from '@/app/pictogram';
import { PointActions } from '@/app/point-actions';
import Redo from '@/app/redo';
import { requireUser } from '@/lib/auth';
import { getPoint, journeyOf, ownerOfPoint } from '@/lib/db';
import { isHabit } from '@/lib/points';
import { words } from '@/lib/request';

type Props = { params: Promise<{ id: string }> };

async function mine(params: Props['params']) {
  const user = await requireUser();
  const id = Number((await params).id);
  return ownerOfPoint(id) === user.id ? getPoint(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const point = await mine(params);
  const w = await words();
  return { title: point ? w.points[point.key] : w.lessons.title };
}

/** Enough to see that it holds. */
const QUOTES = 3;

/** One point from the first mistake to the call where it came out right. */
export default async function Page({ params }: Props) {
  const point = await mine(params);
  if (!point) notFound();
  const w = await words();
  const day = (at: number) =>
    new Date(at).toLocaleDateString(w.locale, { day: 'numeric', month: 'long' });
  return (
    <main className="page">
      <header>
        <Link href="/lessons" className="back">
          <Icon name="back" />
          {w.lesson.all}
        </Link>
        <h1>{w.points[point.key]}</h1>
        <p className="lead">
          {!isHabit(point) && point.state === 'mastered'
            ? point.times
              ? w.lessons.sinceThen
              : w.lessons.alwaysRight
            : point.state === 'mastered'
              ? w.report.sortedWhy
              : point.latest}
        </p>
        <Record record={point.record} />
        {point.state === 'noticed' && <p className="soft">{w.lessons.noticedWhy}</p>}
        {isHabit(point) && <PointActions point={point} />}
      </header>
      <section>
        <h2>{w.lessons.journey}</h2>
        <ol className="journey">
          {journeyOf(point, w).map((step) =>
            step.kind === 'lesson' ? (
              <li key={`lesson-${step.at}`}>
                <span className="avatar sun">
                  <Icon name="bulb" />
                </span>
                <div>
                  <Link href={`/lessons/${step.lessonId}`}>
                    <strong>{w.lessons.played(step.good, step.total)}</strong>
                  </Link>
                  <span className="soft">{day(step.at)}</span>
                </div>
              </li>
            ) : (
              <li key={step.talkId}>
                <span className={`avatar ${step.partner.color}`}>
                  <Face name={step.partner.face} still />
                </span>
                <div>
                  <Link href={`/calls/${step.talkId}`}>
                    <strong>
                      {!step.right
                        ? w.lessons.cameWrong(step.partner.name, step.times)
                        : step.good
                          ? w.lessons.cameRight(step.partner.name)
                          : w.lessons.cameHalf(step.partner.name)}
                    </strong>
                  </Link>
                  <span className="soft">
                    {day(step.at)}
                    {step.right > 0 && `, ${w.lessons.right(step.right, step.right + step.times)}`}
                  </span>
                </div>
                {step.quotes.length > 0 && (
                  <ul className="kept">
                    {step.quotes.slice(0, QUOTES).map((q) => (
                      <li key={q}>
                        <Icon name="check" />
                        <span lang="en">{q}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {step.fixes.map((f, i) => (
                  <Redo key={i} before={f.said} after={f.better}>
                    {f.why}
                  </Redo>
                ))}
              </li>
            ),
          )}
        </ol>
      </section>
    </main>
  );
}
