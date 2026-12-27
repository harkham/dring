import { cleanLesson, isRight, type LessonProof, proofLesson } from './answers.ts';
import { askJson, secondReading } from './codex.ts';
import {
  createLesson,
  getLesson,
  getPoint,
  lastMissed,
  lessonsOf,
  levelOf,
  ownerOfPoint,
  pointFixes,
  pointNotes,
  updateLesson,
} from './db.ts';
import { type ErrorKey, UserError } from './errors.ts';
import type { Language } from './language.ts';
import {
  checkPrompt,
  checkSchema,
  lessonPrompt,
  lessonProofPrompt,
  lessonProofSchema,
  lessonSchema,
} from './prompts.ts';
import { messageOf } from './talks.ts';
import type { LessonContent } from './types.ts';
import { wordsIn } from './words/index.ts';
import { spaced } from './words/spaced.ts';

const store = globalThis as unknown as { dringLessons?: Set<string> };
const jobs = (store.dringLessons ??= new Set());

/** A lesson being written does not survive a server stop: let it be started again. */
export function recoverLesson(id: string) {
  if (getLesson(id)?.status === 'writing' && !jobs.has(id))
    updateLesson(id, { status: 'failed', error: 'interrupted' satisfies ErrorKey });
}

async function write(id: string, language: Language) {
  const { pointId } = getLesson(id)!;
  const { key } = getPoint(pointId)!;
  const done = lessonsOf(pointId)
    .flatMap((l) => l.content?.exercises.map((e) => e.sentence) ?? [])
    .slice(0, 40);
  jobs.add(id);
  updateLesson(id, { status: 'writing' });
  try {
    const draft = await askJson<LessonContent>(
      lessonPrompt(
        {
          key,
          notes: pointNotes(pointId),
          fixes: pointFixes(pointId),
          done,
          missed: lastMissed(pointId),
        },
        levelOf(ownerOfPoint(pointId)!) ?? 'B1',
        language,
      ),
      lessonSchema,
      'medium',
    );
    const proof = await secondReading<LessonProof>(
      lessonProofPrompt(key, draft),
      lessonProofSchema,
    );
    const content = proof ? proofLesson(draft, proof) : draft;
    updateLesson(id, {
      status: 'ready',
      content: language === 'fr' ? spaced(cleanLesson(content)) : cleanLesson(content),
    });
  } catch (e) {
    updateLesson(id, { status: 'failed', error: messageOf(e) });
  } finally {
    jobs.delete(id);
  }
}

/** Writes a lesson on this point. One that is already being written is reused, never duplicated. */
export function startLesson(pointId: number, language: Language) {
  const running = lessonsOf(pointId).find((l) => l.status === 'writing' && jobs.has(l.id));
  if (running) return running.id;
  const id = createLesson(pointId);
  void write(id, language);
  return id;
}

export function retryLesson(id: string, language: Language) {
  if (getLesson(id)?.status !== 'failed') throw new UserError('lessonReady');
  void write(id, language);
}

/** Expected answers are recognised at once; an unexpected free sentence is read by Codex. */
export async function checkAnswer(
  id: string,
  index: number,
  answer: string,
  language: Language,
): Promise<{ correct: boolean; remark: string }> {
  const lesson = getLesson(id);
  const exercise = lesson?.content?.exercises[index];
  if (!lesson || !exercise) throw new UserError('questionNotFound');
  if (isRight(exercise, answer)) return { correct: true, remark: exercise.explanation };
  if (exercise.type !== 'write' || !answer.trim())
    return { correct: false, remark: exercise.explanation };
  return askJson(
    checkPrompt(wordsIn('en').points[getPoint(lesson.pointId)!.key], exercise, answer, language),
    checkSchema,
    'low',
  );
}
