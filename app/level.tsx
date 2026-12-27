'use client';

import { useWords } from '@/app/language';
import { cefrOf, scale } from '@/lib/score';

/** The level first, then how far the next one is. */
export default function Level({ score }: { score: number }) {
  const w = useWords();
  const cefr = cefrOf(score);
  const at = scale.findIndex(([, level]) => level === cefr);
  const [min] = scale[at];
  const next = scale[at + 1];
  const done = next ? (score - min) / (next[0] - min) : 1;
  return (
    <div className="level">
      <strong className="badge">{cefr}</strong>
      <div>
        <p className="meaning">{w.levels[cefr]}</p>
        <span className="bar" aria-hidden="true">
          <i style={{ width: `${Math.max(4, done * 100)}%` }} />
        </span>
        <p>{w.score.outOf100(score, next ? { missing: next[0] - score, level: next[1] } : null)}</p>
      </div>
    </div>
  );
}
