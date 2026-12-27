import type { Metadata } from 'next';
import Link from 'next/link';
import Face from '@/app/face';
import Icon from '@/app/pictogram';
import Split from '@/app/split';
import { requireUser } from '@/lib/auth';
import { weekOf } from '@/lib/db';
import { timeZone, words } from '@/lib/request';
import { dateIn } from '@/lib/today';
import { addDays, mondayOf, weekAsked } from '@/lib/week';

export const dynamic = 'force-dynamic';
export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await words()).week.title,
});

const SHOWN = 5;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ of?: string | string[] }>;
}) {
  const user = await requireUser();
  const w = await words();
  const zone = await timeZone();
  const today = dateIn(zone, Date.now());
  const monday = weekAsked((await searchParams).of, today);
  const week = weekOf(user.id, monday, zone);
  const day = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Date(date).toLocaleDateString(w.locale, { ...options, timeZone: 'UTC' });
  const short = (date: string) => day(date, { day: 'numeric', month: 'long' });
  const most = Math.max(...week.days.map((d) => d.minutes), 1);
  const gap = week.minutes - week.before;

  return (
    <main className="page">
      <Split
        color="lilac"
        stage={
          <>
            <p className="badge">
              <strong>{week.minutes}</strong>
              <span>min</span>
            </p>
            <Face name="olivia" mood={week.minutes ? 1 : 0.5} />
          </>
        }
      >
        <p className="soft">{w.week.dates(short(monday), short(addDays(monday, 6)))}</p>
        <h1>{week.calls ? w.week.minutes(week.minutes) : w.week.nothing}</h1>
        {week.calls ? (
          <p className="lead">
            {w.week.calls(week.calls)}.{' '}
            {week.before > 0 &&
              (gap > 0 ? w.week.more(gap) : gap < 0 ? w.week.less(-gap) : w.week.same)}
          </p>
        ) : (
          <p className="lead">{w.week.nothingLead}</p>
        )}
        <ul className="days">
          {week.days.map((d) => (
            <li key={d.date} aria-current={d.date === today ? 'date' : undefined}>
              <span className="sr">
                {w.week.perDay(day(d.date, { weekday: 'long' }), d.minutes)}
              </span>
              <i
                aria-hidden="true"
                className={d.minutes ? 'on' : undefined}
                style={{ height: `${Math.max(8, (d.minutes / most) * 100)}%` }}
              />
              <span aria-hidden="true">{day(d.date, { weekday: 'narrow' })}</span>
            </li>
          ))}
        </ul>
        <div className="actions">
          <Link className="button tonal" href={`/week?of=${addDays(monday, -7)}`}>
            {w.week.previous}
          </Link>
          {monday < mondayOf(today) && (
            <Link className="button tonal" href={`/week?of=${addDays(monday, 7)}`}>
              {w.week.next}
            </Link>
          )}
        </div>
      </Split>
      <div className="two">
        <section>
          <h2>{week.learnt.length ? w.week.learnt(week.learnt.length) : w.review.title}</h2>
          {week.learnt.length ? (
            <ul className="kept">
              {week.learnt.slice(0, SHOWN).map((text) => (
                <li key={text}>
                  <Icon name="check" />
                  <span lang="en">{text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>{w.week.noneLearnt}</p>
          )}
        </section>
        <div className="stack wide">
          <section>
            <h2>{w.week.solved}</h2>
            {week.solved.length ? (
              <ul className="kept">
                {week.solved.map((key) => (
                  <li key={key}>
                    <Icon name="check" />
                    <span>{w.points[key]}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{w.week.noneSolved}</p>
            )}
          </section>
          <section>
            <h2>{w.week.returning}</h2>
            {week.returning ? (
              <Link className="returning" href={`/lessons/points/${week.returning.id}`}>
                <Icon name="again" />
                <span>
                  <strong>{w.points[week.returning.key]}</strong>
                  {w.week.times(week.returning.times)}
                </span>
              </Link>
            ) : (
              <p>{w.week.noneReturning}</p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
