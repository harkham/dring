'use client';

import type { ReactNode } from 'react';
import { useWords } from '@/app/language';
import { diffWords } from '@/lib/diff';
import Say from './say';

/** What was said, then the same idea put better: only what changes is marked. */
export default function Redo({
  before,
  after,
  children,
}: {
  before: string;
  after: string;
  children: ReactNode;
}) {
  const pieces = diffWords(before, after);
  const w = useWords();
  return (
    <div className="redo">
      <p className="said" lang="en">
        <span className="sr">{w.report.youSaid} </span>
        {pieces.map(
          (p, i) =>
            p.from &&
            (p.from === p.to ? (
              <span key={i}>{p.from} </span>
            ) : (
              <span key={i}>
                <del>{p.from}</del>{' '}
              </span>
            )),
        )}
      </p>
      <p className="better" lang="en">
        <span className="sr">{w.report.better} </span>
        {pieces.map(
          (p, i) =>
            p.to &&
            (p.from === p.to ? (
              <span key={i}>{p.to} </span>
            ) : (
              <span key={i}>
                <mark>{p.to}</mark>{' '}
              </span>
            )),
        )}
        <Say text={after} />
      </p>
      <p className="why">{children}</p>
    </div>
  );
}
