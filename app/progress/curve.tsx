'use client';

import { useRouter } from 'next/navigation';
import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { useWords } from '@/app/language';
import { scale } from '@/lib/score';

export type Dot = { id: string; at: number; title: string; score: number };

const colors = ['blue', 'sky', 'aqua', 'mint', 'lime', 'sun'];
const pad = { top: 8, right: 0, bottom: 30, left: 34 };

/** Scores over time, on the coloured bands of the levels A1 to C2. */
export default function Curve({ dots }: { dots: Dot[] }) {
  const router = useRouter();
  const w = useWords();
  const day = (at: number, long = false) =>
    new Date(at).toLocaleDateString(
      w.locale,
      long
        ? { day: 'numeric', month: 'long', year: 'numeric' }
        : { day: 'numeric', month: 'short' },
    );
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const H = width < 600 ? 270 : 360;
  const inner = Math.max(0, width - pad.left - pad.right);
  const last = dots.length - 1;
  const x = (i: number) => pad.left + (last === 0 ? inner / 2 : 26 + (i / last) * (inner - 52));
  const y = (score: number) => pad.top + (1 - score / 100) * (H - pad.top - pad.bottom);
  const every = Math.max(1, Math.ceil(dots.length / Math.max(1, Math.floor(inner / 84))));
  const hovered = active === null ? null : dots[active];

  const move = (e: PointerEvent) => {
    const px = e.clientX - box.current!.getBoundingClientRect().left;
    setActive(
      dots.reduce((best, _, i) => (Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best), 0),
    );
  };

  return (
    <div className="curve" ref={box} onPointerMove={move} onPointerLeave={() => setActive(null)}>
      {width > 0 && (
        <svg width={width} height={H} role="group" aria-label={w.progress.curve}>
          {scale.map(([min, level], i) => {
            const max = scale[i + 1]?.[0] ?? 100;
            return (
              <g key={level}>
                <rect
                  x={pad.left}
                  width={inner}
                  y={y(max)}
                  height={y(min) - y(max) - 2}
                  className={`band ${colors[i]}`}
                />
                <text x={pad.left - 12} y={y((min + max) / 2)} dy="0.35em" textAnchor="end">
                  {level}
                </text>
              </g>
            );
          })}
          <polyline points={dots.map((d, i) => `${x(i)},${y(d.score)}`).join(' ')} />
          {dots.map((d, i) => (
            <g key={d.id}>
              {(last - i) % every === 0 && (
                <text x={x(i)} y={H - 8} textAnchor="middle">
                  {day(d.at)}
                </text>
              )}
              <circle
                cx={x(i)}
                cy={y(d.score)}
                r={i === active ? 7 : 5}
                tabIndex={0}
                role="link"
                aria-label={w.progress.dot(day(d.at, true), d.title, w.score.points(d.score))}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => router.push(`/calls/${d.id}`)}
                onKeyDown={(e) => e.key === 'Enter' && router.push(`/calls/${d.id}`)}
              />
            </g>
          ))}
          {!hovered && (
            <text x={x(last)} y={y(dots[last].score) - 16} textAnchor="middle" className="end">
              {dots[last].score}
            </text>
          )}
        </svg>
      )}
      {hovered && active !== null && (
        <div
          className="tip"
          style={{
            left: Math.min(Math.max(x(active), 110), Math.max(110, width - 110)),
            top: y(hovered.score) + (hovered.score > 60 ? 16 : -16),
            transform: `translate(-50%, ${hovered.score > 60 ? '0' : '-100%'})`,
          }}
        >
          <strong>{w.score.points(hovered.score)}</strong>
          <span>{hovered.title}</span>
          <span>{day(hovered.at, true)}</span>
        </div>
      )}
    </div>
  );
}
