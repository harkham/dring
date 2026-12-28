'use client';

import { useWords } from '@/app/language';
import type { Tally } from '@/lib/points';

/** How often a point came out right: a bar and the count, never the bar alone. */
export function Accuracy({ times, right }: Tally) {
  const w = useWords();
  const total = times + right;
  return (
    <p className="accuracy">
      <span className="bar" aria-hidden="true">
        <i style={{ width: `${(right / total) * 100}%` }} />
      </span>
      <span>{w.lessons.right(right, total)}</span>
    </p>
  );
}

/** The same thing call after call, the latest one written out. */
export function Record({ record }: { record: Tally[] }) {
  const w = useWords();
  const last = record.at(-1);
  if (!last) return null;
  if (record.length === 1) return <Accuracy {...last} />;
  return (
    <p className="record">
      <span aria-hidden="true">
        {record.slice(-8).map(({ times, right }, i) => (
          <i key={i}>
            <b style={{ height: `${(right / (times + right)) * 100}%` }} />
          </i>
        ))}
      </span>
      {w.lessons.rightLast(last.right, last.times + last.right)}
    </p>
  );
}
