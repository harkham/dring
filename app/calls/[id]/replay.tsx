'use client';

import Link from 'next/link';
import Face from '@/app/face';
import { useWords } from '@/app/language';
import Icon from '@/app/pictogram';
import Say from '@/app/say';
import Split from '@/app/split';
import { place, useAction } from '@/app/use-action';
import type { TalkView } from '@/lib/types';

/** After a scene played again: which sentences came out right this time. */
export default function ReplayView({ talk }: { talk: TalkView }) {
  const w = useWords();
  const { busy, error, go } = useAction();
  const { verdict, items } = talk.replay!;
  const good = items.filter((i) => i.ok).length;
  return (
    <main className="page">
      <Split
        color={talk.partner.color}
        stage={
          <>
            <p className="badge">
              <strong>
                {good}/{items.length}
              </strong>
            </p>
            <Face name={talk.partner.face} mood={0.4 + (0.6 * good) / items.length} />
          </>
        }
      >
        <h1>{verdict}</h1>
        <ul className="placed">
          {items.map((i) => (
            <li key={i.better} className={i.ok ? 'ok' : undefined}>
              <Icon name={i.ok ? 'check' : 'again'} />
              <div>
                <p className="better" lang="en">
                  {i.better}
                </p>
                {!i.ok && i.now ? (
                  <p className="soft">
                    {w.report.thisTime}
                    <span lang="en">{i.now}</span>
                  </p>
                ) : (
                  !i.ok && <p className="soft">{w.report.notSaid}</p>
                )}
                {i.now && <p>{i.note}</p>}
              </div>
              <Say text={i.better} />
            </li>
          ))}
        </ul>
        <div className="actions">
          <Link className="button go" href={`/calls/${talk.replayOf}`}>
            {w.report.backToReport}
          </Link>
          <button
            type="button"
            className="tonal"
            disabled={busy}
            onClick={() => go(() => place({ replayOf: talk.replayOf }))}
          >
            {w.report.replayAgain}
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </Split>
    </main>
  );
}
