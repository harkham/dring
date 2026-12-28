'use client';

import { useWords } from '@/app/language';
import type { Figures } from '@/lib/pace';

/** Which way is up for each figure. */
const rows = [
  ['mistakes', -1],
  ['length', 1],
  ['delay', -1],
  ['speed', 1],
] as const;
/** A smaller move says nothing. */
const CLEAR = 0.1;

/** What was counted, before and now. A clear step forward stands out; a step back is only written. */
export default function FiguresTable({
  before,
  now,
  heads,
}: {
  before: Figures | null;
  now: Figures;
  heads: [before: string, now: string];
}) {
  const w = useWords();
  const show = (key: keyof Figures, value: number | null | undefined) =>
    value == null ? w.figures.none : w.figures.values[key](value);
  return (
    <table className="figures">
      <thead>
        <tr>
          <td />
          {before && <th scope="col">{heads[0]}</th>}
          <th scope="col">{heads[1]}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([key, up]) => {
          const [was, is] = [before?.[key], now[key]];
          if (was == null && is === null) return null;
          const better = was != null && is !== null && (is - was) * up > Math.abs(was) * CLEAR;
          return (
            <tr key={key}>
              <th scope="row">{w.figures.names[key]}</th>
              {before && <td>{show(key, was)}</td>}
              <td className={better ? 'better' : undefined}>
                {show(key, is)}
                {better && <span className="sr"> {w.figures.better}</span>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
