import Link from 'next/link';
import { after } from 'next/server';
import { requireUser } from '@/lib/auth';
import { PER_REVIEW } from '@/lib/cards';
import { codex } from '@/lib/codex';
import {
  callOfTheDay,
  dueCards,
  levelOf,
  listBriefs,
  listPoints,
  listScenes,
  listTalks,
  titleOf,
  weekToReview,
} from '@/lib/db';
import { toWorkOn } from '@/lib/points';
import { timeZone, words } from '@/lib/request';
import { overallScore } from '@/lib/score';
import { INTRO, partnerOf } from '@/lib/situations';
import pkg from '@/package.json';
import Caller from './caller';
import Face from './face';
import FirstCall from './first-call';
import Icon from './pictogram';

export const dynamic = 'force-dynamic';

/** The number lives in package.json only, where each release writes it. */
const Version = () => (
  <p className="version">
    <a href="https://github.com/harkham/dring/releases">Dring {pkg.version}</a>
  </p>
);

export default async function Page() {
  const user = await requireUser();
  const w = await words();
  // Codex takes a few seconds to start: better now than during the call.
  after(() => void codex());
  const talks = listTalks(user.id);
  const level = levelOf(user.id);

  if (!level) {
    const intro = talks.find((t) => t.situation === INTRO);
    return (
      <main className="page">
        <FirstCall
          name={user.name}
          state={
            !intro
              ? 'new'
              : intro.status !== 'done'
                ? 'open'
                : overallScore(intro.report) === null
                  ? 'short'
                  : 'new'
          }
          talkId={intro?.id ?? null}
        />
        <Version />
      </main>
    );
  }

  const paused = talks.find((t) => t.status === 'ready' && t.spentMs > 0);
  const point = listPoints(user.id).find(toWorkOn);
  const zone = await timeZone();
  const today = callOfTheDay(user.id, zone);
  // One that was never rehearsed comes first.
  const brief = listBriefs(user.id).find(
    (b) => b.status === 'ready' && !talks.some((t) => t.briefId === b.id && t.spentMs > 0),
  );
  const lastWeek = weekToReview(user.id, zone);
  const due = Math.min(dueCards(user.id).length, PER_REVIEW);

  return (
    <main className="page">
      <Caller today={today} level={level} scenes={listScenes(user.id)} />
      <ul className="next">
        {paused && (
          <li>
            <Link href={`/calls/${paused.id}`}>
              <span className={`avatar ${partnerOf(paused.situation).color}`}>
                <Face name={partnerOf(paused.situation).face} still />
              </span>
              <span>
                <span className="soft">{w.home.paused(partnerOf(paused.situation).name)}</span>
                <strong>{w.home.resume(titleOf(paused, w))}</strong>
              </span>
            </Link>
          </li>
        )}
        {due > 0 && (
          <li>
            <Link href="/review">
              <span className="avatar mint">
                <Icon name="cards" />
              </span>
              <span>
                <span className="soft">{w.home.review}</span>
                <strong>{w.home.dueCards(due)}</strong>
              </span>
            </Link>
          </li>
        )}
        {point && !due && (
          <li>
            <Link href={`/lessons/points/${point.id}`}>
              <span className="avatar sun">
                <Icon name="bulb" />
              </span>
              <span>
                <span className="soft">
                  {point.state === 'to_check' ? w.home.readyToTry : w.home.helpMost}
                </span>
                <strong>{w.points[point.key]}</strong>
              </span>
            </Link>
          </li>
        )}
        <li>
          {lastWeek ? (
            <Link href={`/week?of=${lastWeek}`}>
              <span className="avatar lilac">
                <Icon name="chart" />
              </span>
              <span>
                <span className="soft">{w.home.weekDone}</span>
                <strong>{w.home.weekReview}</strong>
              </span>
            </Link>
          ) : (
            <Link href={brief ? `/prepare/${brief.id}` : '/prepare'}>
              <span className="avatar lime">
                <Icon name="note" />
              </span>
              <span>
                <span className="soft">{brief ? w.home.prepared : w.home.prepare}</span>
                <strong>{brief?.content?.title ?? w.home.prepareIt}</strong>
              </span>
            </Link>
          )}
        </li>
      </ul>
      <Version />
    </main>
  );
}
