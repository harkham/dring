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

export type Fix = { said: string; better: string; why: string; category: Category };

export type Report = {
  verdict: string;
  summary: string;
  /** Scores from 0 to 10 on a fixed scale (see lib/score.ts), null when there is nothing to judge. */
  criteria: { key: Criterion; score: number | null; detail: string }[];
  strengths: { title: string; detail: string; quote: string | null }[];
  corrections: Fix[];
  weakPoints: { name: string; category: Category; detail: string }[];
  /** Weak points already known that the learner used correctly this time. */
  mastered: string[];
  phrases: { text: string; meaning: string; example: string }[];
};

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
  /** Weak point practised during this call. */
  pointId: number | null;
  status: Status;
  error: string | null;
  report: Report | null;
  spentMs: number;
};

export type PointState = 'learning' | 'to_check' | 'mastered';
export type Point = {
  id: number;
  name: string;
  category: Category;
  state: PointState;
  /** What was noticed most recently. */
  latest: string;
  /** Number of calls in which the mistake came up. */
  seen: number;
  lastSeen: number;
  lesson: { id: string; status: LessonStatus; best: number | null } | null;
};

export type TalkView = Omit<Talk, 'topic' | 'userId'> & {
  title: string;
  partner: { name: string; face: Face; color: string };
  messages: Message[];
  /** Out of 100, null if the call was too short. */
  score: number | null;
  previousScore: number | null;
  words: number;
  /** The learner's share of the words, from 0 to 1. */
  share: number;
  points: Point[];
};

export type LessonStatus = 'writing' | 'failed' | 'ready';
/** "choice": pick an option. "gap": fill in ___. "write": fix a sentence, or put a situation into words. */
export type Exercise = {
  type: 'choice' | 'gap' | 'write';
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
export type LessonView = Lesson & {
  point: string;
  attempts: { good: number; total: number; at: number }[];
};
