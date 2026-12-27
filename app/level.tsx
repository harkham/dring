'use client';

import { useWords } from '@/app/language';
import { cefrOf, scale } from '@/lib/score';

/** The level next to the face of the partner, large. */
export function Badge({ score }: { score: number }) {
  const w = useWords();
  return (
    <p className="badge">
      <strong>{cefrOf(score)}</strong>
      <span>{w.score.points(score)}</span>
    </p>
  );
}

/** What the level means, and how far the next one is. */
export default function Level({ score }: { score: number }) {
  const w = useWords();
  const cefr = cefrOf(score);
  const at = scale.findIndex(([, level]) => level === cefr);
  const [min] = scale[at];
  const next = scale[at + 1];
  const done = next ? (score - min) / (next[0] - min) : 1;
  return (
    <div className="level">
      <h2>{w.levels[cefr]}</h2>
      <span className="bar" aria-hidden="true">
        <i style={{ width: `${Math.max(4, done * 100)}%` }} />
      </span>
      <p className="soft">
        {w.score.outOf100(score, next ? { missing: next[0] - score, level: next[1] } : null)}
      </p>
    </div>
  );
}
