'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import Face from '@/app/face';
import { useWords } from '@/app/language';
import Icon from '@/app/pictogram';
import { writeLesson } from '@/app/point-actions';
import Say from '@/app/say';
import Split from '@/app/split';
import { place, useAction } from '@/app/use-action';
import { normalizeAnswer } from '@/lib/answers';
import { api } from '@/lib/api';
import { PASS } from '@/lib/points';
import type { LessonView } from '@/lib/types';

type Verdict = { correct: boolean; remark: string };

export default function Exercises({
  lesson,
  onLeave,
}: {
  lesson: LessonView;
  onLeave: () => void;
}) {
  const { exercises, mission } = lesson.content!;
  const [index, setIndex] = useState(0);
  const w = useWords();
  const [answer, setAnswer] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [good, setGood] = useState(0);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const sentence = useRef<HTMLTextAreaElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const { busy, error: goError, go } = useAction();
  const exercise = exercises[index];
  const total = exercises.length;

  // With a keyboard, Enter is enough to go on: answer, read the correction, continue.
  useEffect(() => {
    if (verdict) next.current?.focus();
    else (input.current ?? sentence.current)?.focus();
  }, [verdict]);

  const check = async (value: string) => {
    if (!value.trim() || checking || verdict) return;
    setAnswer(value);
    setChecking(true);
    setError('');
    try {
      const result = await api<Verdict>(`/lessons/${lesson.id}/check`, { index, answer: value });
      setVerdict(result);
      if (result.correct) setGood((g) => g + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setChecking(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void check(answer);
  };
  const forward = async () => {
    setError('');
    if (index === total - 1) {
      try {
        await api(`/lessons/${lesson.id}/attempt`, { good });
      } catch (e) {
        return setError((e as Error).message);
      }
    }
    setIndex(index + 1);
    setAnswer('');
    setVerdict(null);
  };
  const restart = () => {
    setIndex(0);
    setGood(0);
  };

  if (!exercise) {
    const passed = good / total >= PASS;
    return (
      <main className="page">
        <Split color={passed ? 'mint' : 'sun'} stage={<Face name="alex" mood={passed ? 1 : 0.4} />}>
          <h1>{passed ? w.lesson.passed(good, total) : w.lesson.notYet(good, total)}</h1>
          <p className="lead">{passed ? mission : w.lesson.need(Math.ceil(PASS * total))}</p>
          <div className="actions">
            {passed ? (
              <>
                <button
                  type="button"
                  className="go"
                  disabled={busy}
                  onClick={() => go(() => place({ pointId: lesson.pointId }))}
                >
                  <Icon name="phone" />
                  {w.lesson.callAlex}
                </button>
                <button
                  type="button"
                  className="tonal"
                  disabled={busy}
                  onClick={() => go(() => writeLesson(lesson.pointId))}
                >
                  {w.lesson.more}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="go" onClick={onLeave}>
                  {w.lesson.back}
                </button>
                <button type="button" className="tonal" onClick={restart}>
                  {w.lesson.playAgain}
                </button>
              </>
            )}
          </div>
          {goError && (
            <p className="notice" role="alert">
              {goError}
            </p>
          )}
        </Split>
      </main>
    );
  }

  const [before, after] = exercise.sentence.split('___');
  const expected = exercise.answers[0];
  const full =
    exercise.type === 'write'
      ? expected
      : after === undefined
        ? ''
        : exercise.sentence.replace('___', expected).replace(/\s*\([^)]*\)\s*$/, '');
  return (
    <main className="page exercise">
      <div className="steps">
        <button type="button" onClick={onLeave} aria-label={w.lesson.back} title={w.lesson.back}>
          <Icon name="close" />
        </button>
        <progress max={total} value={index + (verdict ? 1 : 0)} aria-label={w.lesson.progress} />
        <span>{w.score.outOf(index + 1, total)}</span>
      </div>
      <form onSubmit={submit}>
        <h1>{exercise.instruction}</h1>
        {exercise.type === 'gap' ? (
          <p className="sentence" lang="en">
            {before}
            <input
              ref={input}
              lang="en"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              readOnly={!!verdict}
              aria-label={w.lesson.yourAnswer}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              size={Math.max(8, expected.length + 3)}
            />
            {after}
          </p>
        ) : (
          <p className="sentence" lang={exercise.type === 'write' ? undefined : 'en'}>
            {after === undefined ? (
              exercise.sentence
            ) : (
              <>
                {before}
                <span className="gap">
                  <span className="sr">{w.lesson.blank}</span>
                </span>
                {after}
              </>
            )}
          </p>
        )}
        {exercise.type === 'choice' && (
          <div className="answers" lang="en">
            {exercise.options.map((o) => (
              <button
                key={`${index}-${o}`}
                type="button"
                onClick={() => check(o)}
                disabled={!!verdict || checking}
                className={!verdict ? '' : o === expected ? 'right' : o === answer ? 'wrong' : ''}
              >
                {o}
              </button>
            ))}
          </div>
        )}
        {exercise.type === 'write' && (
          <label className="write">
            {w.lesson.yourSentence}
            <textarea
              ref={sentence}
              rows={3}
              lang="en"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }}
              enterKeyHint="done"
              readOnly={!!verdict}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
        )}
        {!verdict && exercise.type !== 'choice' && (
          <div className="actions">
            <button type="submit" className="go" disabled={!answer.trim() || checking}>
              {checking ? w.lesson.checking : w.lesson.check}
            </button>
          </div>
        )}
      </form>
      <div
        role="status"
        className={verdict ? `answered ${verdict.correct ? 'mint' : 'sun'}` : undefined}
      >
        {verdict && (
          <>
            <Face name="alex" mood={verdict.correct ? 1 : -0.2} />
            <div>
              <p className="react">{verdict.correct ? w.lesson.right : w.lesson.wrong}</p>
              {(!verdict.correct ||
                (exercise.type === 'write' &&
                  normalizeAnswer(answer) !== normalizeAnswer(expected))) && (
                <p>
                  {verdict.correct ? w.lesson.also : w.lesson.shouldBe}{' '}
                  <strong lang="en">{expected}</strong> {full && <Say text={full} />}
                </p>
              )}
              <p>{verdict.remark}</p>
            </div>
            <button type="button" ref={next} className="go" onClick={forward}>
              {index === total - 1 ? w.lesson.result : w.lesson.next}
            </button>
          </>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
