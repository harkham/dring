'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import Face from '@/app/face';
import { useWords } from '@/app/language';
import Icon from '@/app/pictogram';
import { writeLesson } from '@/app/point-actions';
import Say from '@/app/say';
import Split from '@/app/split';
import { place, useAction } from '@/app/use-action';
import { normalizeAnswer, withoutHint } from '@/lib/answers';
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
  const [missed, setMissed] = useState<{ index: number; answer: string }[]>([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const sentence = useRef<HTMLTextAreaElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const { busy, error: goError, go } = useAction();
  const exercise = exercises[index];
  const total = exercises.length;
  const good = total - missed.length;

  /** Out loud, nobody listens: the learner looks at the answer, then says whether they had it. */
  const [shown, setShown] = useState(false);
  const main = useRef<HTMLButtonElement>(null);

  // With a keyboard, Enter is enough to go on: answer, read the correction, continue.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each question and each answer moves the focus
  useEffect(() => {
    if (verdict) next.current?.focus();
    else (input.current ?? sentence.current ?? main.current)?.focus();
  }, [verdict, shown, index]);

  const check = async (value: string) => {
    if (!value.trim() || checking || verdict) return;
    setAnswer(value);
    setChecking(true);
    setError('');
    try {
      const result = await api<Verdict>(`/lessons/${lesson.id}/check`, { index, answer: value });
      setVerdict(result);
      if (!result.correct) setMissed((m) => [...m, { index, answer: value }]);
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
  const forward = async (all = missed) => {
    setError('');
    if (index === total - 1) {
      try {
        await api(`/lessons/${lesson.id}/attempt`, { missed: all });
      } catch (e) {
        return setError((e as Error).message);
      }
    }
    setIndex(index + 1);
    setAnswer('');
    setVerdict(null);
    setShown(false);
  };
  const judge = (had: boolean) => {
    const all = had ? missed : [...missed.filter((m) => m.index !== index), { index, answer: '' }];
    setMissed(all);
    void forward(all);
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
                <button
                  type="button"
                  className="tonal"
                  disabled={busy}
                  onClick={() => go(() => writeLesson(lesson.pointId))}
                >
                  {busy ? w.lessons.opening : w.lesson.moreOnMissed}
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
  const spoken = exercise.type === 'speak';
  const full =
    exercise.type === 'write' || spoken
      ? expected
      : after === undefined
        ? ''
        : withoutHint(exercise.sentence).replace('___', expected);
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
          <p className="sentence" lang={exercise.type === 'write' || spoken ? undefined : 'en'}>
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
        {spoken && !shown && <p className="soft">{w.review.aloud}</p>}
        {!verdict && exercise.type !== 'choice' && !spoken && (
          <div className="actions">
            <button type="submit" className="go" disabled={!answer.trim() || checking}>
              {checking ? w.lesson.checking : w.lesson.check}
            </button>
          </div>
        )}
      </form>
      <div
        role="status"
        className={
          verdict
            ? `answered ${verdict.correct ? 'mint' : 'sun'}`
            : shown
              ? 'answered mint'
              : undefined
        }
      >
        {shown && (
          <>
            <Face name="alex" mood={0.7} />
            <div>
              <div className="react aloud">
                <p lang="en">{expected}</p>
                <Say text={expected} />
              </div>
              {exercise.answers.length > 1 && (
                <p>
                  {w.lesson.also} <span lang="en">{exercise.answers[1]}</span>
                </p>
              )}
              <p>{exercise.explanation}</p>
            </div>
          </>
        )}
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
            <button type="button" ref={next} className="go" onClick={() => forward()}>
              {index === total - 1 ? w.lesson.result : w.lesson.next}
            </button>
          </>
        )}
      </div>
      {spoken && (
        <div className="judge">
          {shown ? (
            <>
              <button type="button" className="tonal" onClick={() => judge(false)}>
                {w.review.notYet}
              </button>
              <button type="button" className="go" ref={main} onClick={() => judge(true)}>
                {w.review.knew}
              </button>
            </>
          ) : (
            <button type="button" className="go" ref={main} onClick={() => setShown(true)}>
              {w.review.show}
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
