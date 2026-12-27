import Link from 'next/link';
import { after } from 'next/server';
import { requireUser } from '@/lib/auth';
import { codex } from '@/lib/codex';
import { levelOf, listPoints, listTalks, titleOf } from '@/lib/db';
import { words } from '@/lib/request';
import { overallScore } from '@/lib/score';
import { INTRO, partnerOf, situations } from '@/lib/situations';
import pkg from '@/package.json';
import Caller from './caller';
import FirstCall from './first-call';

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
  const point = listPoints(user.id).find((p) => p.state !== 'mastered');
  // Suggest someone not called yet, or else the one called the longest ago.
  const lastCall = (id: string) => talks.find((t) => t.situation === id)?.createdAt ?? 0;
  const suggested = situations.reduce((best, s) => (lastCall(s.id) < lastCall(best.id) ? s : best));

  return (
    <main className="page">
      <Caller first={suggested.id} level={level} />
      {(paused || point) && (
        <ul className="next">
          {paused && (
            <li>
              <span>{w.home.paused(partnerOf(paused.situation).name)}</span>
              <Link href={`/calls/${paused.id}`}>{w.home.resume(titleOf(paused, w))}</Link>
            </li>
          )}
          {point && (
            <li>
              <span>{point.state === 'to_check' ? w.home.readyToTry : w.home.helpMost}</span>
              <Link href={`/lessons#point-${point.id}`}>{point.name}</Link>
            </li>
          )}
        </ul>
      )}
      <Version />
    </main>
  );
}
