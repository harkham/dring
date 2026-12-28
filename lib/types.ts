import type { Figures, Turn } from './pace.ts';
import type { Tally } from './points.ts';
import type { SituationId } from './situations.ts';
import type { PointKey } from './syllabus.ts';

/** Characters drawn in app/face.tsx. */
export type Face =
  'alex' | 'maya' | 'sam' | 'rachel' | 'olivia' | 'ben' | 'tom' | 'priya' | 'daniel' | 'robin';
export const levels = ['A1', 'A2', 'B1', 'B2', 'C1'] as const;
/** The level at which the partner speaks. */
export type Level = (typeof levels)[number];
export type Cefr = Level | 'C2';
/** "after": everything waits for the report. "live": the partner also corrects mistakes during the call. */
export type Correction = 'after' | 'live';
export type Status = 'ready' | 'reporting' | 'report_failed' | 'done';

export const criteria = [
  'grammar',
  'vocabulary',
  'fluency',
  'comprehension',
  'interaction',
] as const;
export type Criterion = (typeof criteria)[number];
export const categories = ['grammar', 'vocabulary', 'phrasing'] as const;
export type Category = (typeof categories)[number];

export type Fix = {
  said: string;
  better: string;
  why: string;
  category: Category;
  /** The point of English behind it (see lib/syllabus.ts), when there is one. */
  point?: PointKey;
};

export type Report = {
  verdict: string;
  summary: string;
  /** Scores from 0 to 10 on a fixed scale (see lib/score.ts), null when there is nothing to judge. */
  criteria: { key: Criterion; score: number | null; detail: string }[];
  strengths: { title: string; detail: string; quote: string | null }[];
  corrections: Fix[];
  /** Counted from the corrections. "quotes": when the same point came out right in this call. */
  weakPoints: { key: PointKey; times: number; quotes: string[]; detail: string }[];
  /** Points used correctly this time, with the sentences that show it. */
  used: { key: PointKey; quotes: string[] }[];
  /** The one thing to work on after this call, and how. */
  focus: { key: PointKey; tip: string } | null;
  phrases: { text: string; meaning: string; example: string }[];
  /** After a story: each question, and whether the answer showed that it was understood. */
  story?: { question: string; ok: boolean; detail: string }[];
  /** What the partner will remember next time. Missing from older reports. */
  memory?: string[];
};

/** The same scene played again: was each corrected sentence said properly this time? */
export type Replay = {
  verdict: string;
  items: { said: string; better: string; ok: boolean; now: string | null; note: string }[];
};

/** "talk": a conversation. "listen": the partner tells a story, then asks about it. */
export type Mode = 'talk' | 'listen';

/** A real conversation that is coming up, prepared from what the learner pasted. */
export type BriefContent = {
  title: string;
  /** Who plays the other person (see lib/situations.ts). */
  situation: string;
  /** One or two sentences to the learner: who they will talk to and what to aim for. */
  goal: string;
  /** For the partner, in English. */
  role: string;
  facts: string[];
  /** What the other person is likely to ask, and how to go about it. */
  questions: { text: string; advice: string }[];
  phrases: { text: string; meaning: string; example: string }[];
};
export type Brief = {
  id: string;
  userId: string;
  createdAt: number;
  status: LessonStatus;
  error: string | null;
  /** What was pasted. Erased as soon as the content is written. */
  source: string;
  content: BriefContent | null;
};
export type BriefView = Omit<Brief, 'source' | 'userId'>;

export type Message = { role: 'user' | 'assistant'; text: string };

export type User = { id: string; name: string; email: string | null };

export type Talk = {
  id: string;
  userId: string;
  createdAt: number;
  situation: string;
  /** Subject typed by the learner, empty for the ready-made situations. */
  topic: string;
  level: Level;
  minutes: number;
  correction: Correction;
  mode: Mode;
  /** The real conversation being rehearsed. */
  briefId: string | null;
  /** Weak point practised during this call. */
  pointId: number | null;
  /** The call of which this one plays the scene again. */
  replayOf: string | null;
  replay: Replay | null;
  status: Status;
  error: string | null;
  report: Report | null;
  spentMs: number;
  /** The learner's answers, timed. */
  pace: Turn[];
};

/**
 * "noticed": a single mistake so far, which may be a slip. "to_check": on the right track, to be confirmed in a call
 * another day.
 */
export type PointState = 'noticed' | 'learning' | 'to_check' | 'mastered';
export type Point = {
  id: number;
  key: PointKey;
  state: PointState;
  /** What was noticed most recently. */
  latest: string;
  /** Number of calls in which the mistake came up. 0 when it was only ever used correctly. */
  seen: number;
  /** Number of mistakes, all calls together. */
  times: number;
  lastSeen: number;
  /** Each call in which it came up, the oldest first. */
  record: ({ at: number } & Tally)[];
  lesson: { id: string; status: LessonStatus; best: number | null } | null;
  /** Where it comes up most naturally. */
  situation: SituationId | null;
};

/** What happened to a point, one call or one lesson after the other. */
export type Step = { at: number } & (
  | {
      kind: 'call';
      talkId: string;
      title: string;
      partner: { name: string; face: Face; color: string };
      fixes: Fix[];
      quotes: string[];
      times: number;
      right: number;
      good: boolean;
    }
  | { kind: 'lesson'; lessonId: string; good: number; total: number }
);

/** A sentence to say again a few days later. "fix": the front is what was said. "phrase": the front is the meaning. */
export type Card = {
  id: number;
  kind: 'fix' | 'phrase';
  front: string;
  back: string;
  note: string;
};

/** A situation written by the learner, to be played again whenever they like. */
export type Scene = { id: number; name: string; topic: string };

export type TalkView = Omit<Talk, 'topic' | 'userId' | 'pace'> & {
  title: string;
  partner: { name: string; face: Face; color: string };
  messages: Message[];
  /** Out of 100, null if the call was too short. */
  score: number | null;
  previousScore: number | null;
  words: number;
  /** What was counted in this call, and on average in the three before. Null when they spoke too little. */
  figures: { now: Figures; before: Figures | null } | null;
  /** The learner's share of the words, from 0 to 1. */
  share: number;
  points: Point[];
  /** What to say during this call, when it was prepared or is played again, and whether it was heard. */
  targets: { text: string; heard: boolean }[];
};

export type LessonStatus = 'writing' | 'failed' | 'ready';
/**
 * "choice": pick an option. "gap": fill in ___. "write": fix a sentence, or put a situation into words.
 * "speak": say it out loud, look, and be honest: nobody listens before the call.
 */
export type Exercise = {
  type: 'choice' | 'gap' | 'write' | 'speak';
  instruction: string;
  sentence: string;
  options: string[];
  /** Every accepted answer, the most natural one first. */
  answers: string[];
  explanation: string;
};
export type LessonContent = {
  title: string;
  goal: string;
  rules: { title: string; text: string; examples: { text: string; meaning: string }[] }[];
  trap: { wrong: string; right: string; why: string };
  exercises: Exercise[];
  /** A situation in which to use the point out loud. */
  mission: string;
};
export type Lesson = {
  id: string;
  pointId: number;
  createdAt: number;
  status: LessonStatus;
  error: string | null;
  content: LessonContent | null;
};
/** A question answered wrong, kept to write the next lesson. */
export type Miss = { sentence: string; answer: string; expected: string };
export type LessonView = Lesson & {
  point: PointKey;
  /** The learner's own sentences on this point, the most recent first. */
  fixes: Fix[];
  attempts: { good: number; total: number; at: number }[];
};
