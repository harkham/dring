'use client';

import Link from 'next/link';
import { useWords } from '@/app/language';
import { api } from '@/lib/api';
import type { Point } from '@/lib/types';
import { place, useAction } from './use-action';

export const writeLesson = async (pointId: number) =>
  `/lessons/${(await api<{ id: string }>(`/points/${pointId}/lesson`)).id}`;

/** The natural next step for a point: the lesson first, then speaking. */
export function PointActions({ point }: { point: Pick<Point, 'id' | 'state' | 'lesson'> }) {
  const w = useWords();
  const { busy, error, go } = useAction();
  const lesson = point.lesson && point.lesson.status !== 'failed' ? point.lesson : null;
  const speak = (
    <button
      type="button"
      key="speak"
      className={point.state === 'to_check' ? 'primary' : 'secondary'}
      disabled={busy}
      onClick={() => go(() => place({ pointId: point.id }))}
    >
      {w.lessons.tryIt}
    </button>
  );
  const main = point.state === 'learning' ? 'button primary' : 'button secondary';
  return (
    <div className="actions">
      {point.state === 'to_check' && speak}
      {lesson ? (
        <Link className={main} href={`/lessons/${lesson.id}`}>
          {lesson.best === null ? w.lessons.open : w.lessons.review}
        </Link>
      ) : (
        <button
          type="button"
          className={main}
          disabled={busy}
          onClick={() => go(() => writeLesson(point.id))}
        >
          {busy ? w.lessons.opening : w.lessons.create}
        </button>
      )}
      {point.state !== 'to_check' && lesson && speak}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
