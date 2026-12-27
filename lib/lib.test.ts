import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanLesson, isRight } from './answers.ts';
import { cleanBrief } from './briefs.ts';
import { cardsOf, nextStep, placed, used } from './cards.ts';
import { mayEnter, readConfig } from './config.ts';
import { diffWords } from './diff.ts';
import { parseLanguage } from './language.ts';
import { type Event, pointState } from './points.ts';
import { isPushService } from './push.ts';
import { quotaFrom } from './quota.ts';
import { cleanReport } from './report.ts';
import { cefrOf, countWords, overallScore, partnerLevel } from './score.ts';
import { dateIn, hourIn, pickToday } from './today.ts';
import { mergeTurns } from './turns.ts';
import type { Exercise, LessonContent, Message, Report } from './types.ts';
import { addDays, mondayOf, weekAsked } from './week.ts';
import { wordsIn } from './words/index.ts';
import { spaced } from './words/spaced.ts';

const long =
  'I am working here since three years and I like it very much because the people are really nice with me, so I want to stay for a long time and to learn more things about the product and the customers every day.';
const messages = [
  { role: 'assistant' as const, text: 'How long have you been here?' },
  { role: 'user' as const, text: long },
];
const report = (patch: Partial<Report> = {}): Report => ({
  verdict: '',
  summary: '',
  strengths: [],
  corrections: [],
  weakPoints: [],
  mastered: [],
  phrases: [],
  criteria: [
    { key: 'grammar', score: 5, detail: '' },
    { key: 'vocabulary', score: 6, detail: '' },
  ],
  ...patch,
});
const fix = (said: string, better: string) => ({
  said,
  better,
  why: '',
  category: 'grammar' as const,
});

test('the score is weighted, and missing without grammar or vocabulary', () => {
  assert.equal(overallScore(cleanReport(report(), messages, [])), 55);
  assert.equal(
    overallScore(report({ criteria: [{ key: 'grammar', score: 5, detail: '' }] })),
    null,
  );
  assert.equal(overallScore(null), null);
});
test('the level follows the score', () => {
  assert.deepEqual([0, 24, 25, 45, 65, 85, 95, 100].map(cefrOf), [
    'A1',
    'A1',
    'A2',
    'B1',
    'B2',
    'C1',
    'C2',
    'C2',
  ]);
});
test('no score and no opinion on weak points when the call is too short', () => {
  const short = [{ role: 'user' as const, text: "Hello, I'm fine." }];
  const r = cleanReport(
    report({
      weakPoints: [{ name: 'Articles', category: 'grammar', detail: '' }],
      mastered: ['Tenses'],
    }),
    short,
    ['Tenses'],
  );
  assert.ok(r.criteria.every((c) => c.score === null));
  assert.deepEqual([r.weakPoints, r.mastered], [[], []]);
  assert.equal(countWords("Hello, I'm fine."), 3);
});
test('drops corrections that are made up, useless, repeated or about the partner', () => {
  const r = cleanReport(
    report({
      corrections: [
        fix('I am working here since three years', 'I have been working here for three years'),
        fix('i am working here since three years', "I've worked here for three years"),
        fix('I like it very much', 'I like it, very much.'),
        fix('I have went there', 'I went there'),
        fix('How long have you been here', 'How long were you here'),
      ],
    }),
    messages,
    [],
  );
  assert.deepEqual(
    r.corrections.map((c) => c.said),
    ['I am working here since three years'],
  );
});
test('a known point keeps its name and cannot be both missed and mastered', () => {
  const weak = (name: string) => ({ name, category: 'grammar' as const, detail: '' });
  const r = cleanReport(
    report({
      weakPoints: [weak('for or since'), weak('For or “since”')],
      mastered: ['For or “since”', 'Articles', 'Unknown'],
    }),
    messages,
    ['For or “since”', 'Articles'],
  );
  assert.deepEqual(
    r.weakPoints.map((p) => p.name),
    ['For or “since”'],
  );
  assert.deepEqual(r.mastered, ['Articles']);
});
test('compares two sentences word by word', () => {
  assert.deepEqual(diffWords('I am here since three years', 'I have been here for three years.'), [
    { from: 'I', to: 'I' },
    { from: 'am', to: 'have been' },
    { from: 'here', to: 'here' },
    { from: 'since', to: 'for' },
    { from: 'three years.', to: 'three years.' },
  ]);
  assert.deepEqual(diffWords('He like it', 'He likes it a lot'), [
    { from: 'He', to: 'He' },
    { from: 'like', to: 'likes' },
    { from: 'it', to: 'it' },
    { from: '', to: 'a lot' },
  ]);
});
test('a point is only mastered by speaking', () => {
  const talk = (at: number, ok: boolean): Event => ({ kind: 'talk', at, ok });
  const lesson = (at: number, score: number): Event => ({ kind: 'lesson', at, score });
  assert.equal(pointState([talk(1, false), lesson(2, 0.5)]), 'learning');
  assert.equal(pointState([lesson(2, 0.9), talk(1, false)]), 'to_check');
  assert.equal(pointState([talk(1, false), lesson(2, 0.9), talk(3, true)]), 'mastered');
  assert.equal(
    pointState([talk(1, false), lesson(2, 0.9), talk(3, true), lesson(4, 0.2)]),
    'mastered',
  );
  assert.equal(pointState([talk(1, false), lesson(2, 0.9), talk(3, false)]), 'learning');
});

const exercise = (patch: Partial<Exercise>): Exercise => ({
  type: 'write',
  instruction: '',
  sentence: 'x',
  options: [],
  answers: [],
  explanation: '',
  ...patch,
});
test('accepts contractions, case and punctuation, but not an empty or wrong answer', () => {
  const e = exercise({ answers: ['I have lived here for ten years.'] });
  assert.ok(isRight(e, 'i’ve lived here for ten years'));
  assert.ok(isRight(exercise({ answers: ["I can't go"] }), 'I cannot go!'));
  assert.ok(!isRight(e, 'I live here since ten years'));
  assert.ok(!isRight(e, ' ... '));
  assert.ok(
    isRight(
      exercise({ type: 'gap', sentence: 'I ___ here (be).', answers: ['have been'] }),
      'I have been here (be)',
    ),
  );
});
test('drops exercises without a clear answer and keeps the right option', () => {
  const ok = exercise({
    type: 'choice',
    sentence: 'I ___',
    options: ['am', 'is', 'are'],
    answers: ['am'],
  });
  const lesson = (exercises: Exercise[]) => ({ exercises }) as LessonContent;
  const bad = [
    exercise({ type: 'gap', sentence: 'no gap', answers: ['a'] }),
    exercise({ type: 'choice', options: ['a', 'b'], answers: ['c'] }),
    exercise({ answers: [] }),
  ];
  const cleaned = cleanLesson(lesson([ok, ...bad, ok, { ...ok, sentence: 'I _____' }]), () => 0);
  assert.equal(cleaned.exercises.length, 3);
  assert.equal(cleaned.exercises[2].sentence, 'I ___');
  assert.deepEqual([...cleaned.exercises[0].options].sort(), ['am', 'are', 'is']);
  assert.throws(() => cleanLesson(lesson([ok, ...bad])));
});
test('a "Mmm" from the partner does not cut the sentence in two', () => {
  const [you, them] = ['user' as const, 'assistant' as const];
  assert.deepEqual(
    mergeTurns([
      { role: them, text: 'Hi.Tell me more' },
      { role: you, text: 'I worked for the' },
      { role: them, text: 'Mmm.' },
      { role: you, text: 'hospitals .I liked it' },
      { role: them, text: 'Mm-hmm.Great, at 9.30?' },
    ]),
    [
      { role: them, text: 'Hi. Tell me more' },
      { role: you, text: 'I worked for the hospitals. I liked it' },
      { role: them, text: 'Mm-hmm. Great, at 9.30?' },
    ],
  );
  assert.equal(
    mergeTurns([
      { role: you, text: 'Is it open?' },
      { role: them, text: 'Yes.' },
      { role: you, text: 'Good' },
    ]).length,
    3,
  );
});
test('partners adapt to the last three reports, comprehension included', () => {
  const marks = (speak: number, hear: number | null) =>
    report({
      criteria: [
        { key: 'grammar', score: speak, detail: '' },
        { key: 'vocabulary', score: speak, detail: '' },
        { key: 'comprehension', score: hear, detail: '' },
      ],
    });
  assert.equal(partnerLevel([]), null);
  assert.equal(partnerLevel([null, report({ criteria: [] })]), null);
  assert.equal(partnerLevel([marks(4, null)]), 'A2');
  assert.equal(partnerLevel([marks(4, 8)]), 'B1');
  assert.equal(partnerLevel([marks(10, 10)]), 'C1');
  assert.equal(partnerLevel([marks(1, 1)]), 'A1');
  assert.equal(partnerLevel([marks(5, 5), null, marks(5, 5), marks(5, 5), marks(10, 10)]), 'B1');
});
test('online, sign-in and the guest list are required', () => {
  assert.equal(readConfig({}).google, null);
  assert.throws(() => readConfig({ BASE_URL: 'https://example.com' }));
  assert.throws(() => readConfig({ BASE_URL: 'https://example.com', BEHIND_LOGIN: '0' }));
  assert.equal(readConfig({ BASE_URL: 'https://example.com', BEHIND_LOGIN: '1' }).google, null);
  assert.throws(() =>
    readConfig({
      BASE_URL: 'https://example.com',
      GOOGLE_CLIENT_ID: 'a',
      GOOGLE_CLIENT_SECRET: 'b',
    }),
  );
  const { allowed } = readConfig({
    BASE_URL: 'https://example.com/',
    GOOGLE_CLIENT_ID: 'a',
    GOOGLE_CLIENT_SECRET: 'b',
    ALLOWED_EMAILS: 'Ana@example.com, ',
  });
  assert.ok(mayEnter(allowed, 'ana@example.COM', true));
  assert.ok(!mayEnter(allowed, 'ana@example.com', false));
  assert.ok(!mayEnter(allowed, 'tom@example.com', true));
});

test('follows the language that was chosen, then the one of the browser', () => {
  assert.equal(parseLanguage('en', 'fr-FR,fr;q=0.9'), 'en');
  assert.equal(parseLanguage(undefined, 'fr-FR,fr;q=0.9,en;q=0.8'), 'fr');
  assert.equal(parseLanguage('xx', 'de-DE, en;q=0.8'), 'en');
  assert.equal(parseLanguage(undefined, null), 'en');
});
test('French signs never end up alone on a line', () => {
  assert.deepEqual(spaced({ a: ['dis « an » : non ?'], n: 3, z: null }), {
    a: ['dis «\u00a0an\u00a0»\u00a0: non\u00a0?'],
    n: 3,
    z: null,
  });
  assert.equal(wordsIn('fr').home.resume('Au restaurant'), 'Reprendre «\u00a0Au restaurant\u00a0»');
});

const user = (text: string): Message => ({ role: 'user', text });

test('a card comes back later each time it is known, and tomorrow when it is not', () => {
  const day = 86_400_000;
  const days = (step: number, right: boolean) => {
    const { dueAt } = nextStep(step, right, 0);
    return dueAt === null ? null : Math.ceil(dueAt / day);
  };
  assert.deepEqual(
    [0, 1, 2, 3].map((s) => days(s, true)),
    [3, 7, 21, null],
  );
  assert.equal(days(2, false), 1);
  assert.equal(nextStep(2, false, 0).step, 0);
});
test('a report gives a few cards, the first ones', () => {
  const cards = cardsOf(
    report({
      corrections: ['a', 'b', 'c', 'd', 'e'].map((s) => fix(s, `${s}!`)),
      phrases: ['p', 'q'].map((text) => ({ text, meaning: 'm', example: 'e' })),
    }),
  );
  assert.deepEqual(
    cards.map((c) => c.back),
    ['a!', 'b!', 'c!', 'd!', 'p', 'q'],
  );
});
test('a phrase counts once it is said, by the learner', () => {
  assert.ok(used('I’d rather…', [user("Well, I'd rather stay home.")]));
  assert.ok(!used('I’d rather…', [{ role: 'assistant', text: "I'd rather go." }]));
  assert.ok(!used('…', [user('Hello.')]));
});
test('a correction counts once every changed piece is said, the rest being free', () => {
  const [said, better] = [
    'I am working here since three years',
    'I have been working here for three years',
  ];
  assert.ok(placed(said, better, [user('Yes, I have been working there for three years now.')]));
  assert.ok(!placed(said, better, [user('I am working here for three years.')]));
  assert.ok(!placed(said, better, [user('Thank you for that.')]));
  assert.ok(!placed(said, better, []));
});
test('the call of the day changes with the date and leaves out what is mastered', () => {
  const points = [
    { id: 1, name: 'Past', state: 'learning' as const, situation: 'chat' as const },
    { id: 2, name: 'Articles', state: 'learning' as const, situation: null },
    { id: 3, name: 'Questions', state: 'mastered' as const, situation: null },
  ];
  const on = (date: string) => pickToday(date, points, 'debate').point?.id;
  assert.equal(on('2026-12-27'), on('2026-12-27'));
  assert.deepEqual([on('2026-12-27'), on('2026-12-28')].sort(), [1, 2]);
  assert.deepEqual(pickToday('2026-12-27', [], 'debate'), { situation: 'debate', point: null });
});
test('the day and the hour are those of the learner', () => {
  const at = Date.UTC(2026, 11, 27, 23, 30);
  assert.equal(dateIn('Europe/Paris', at), '2026-12-28');
  assert.equal(hourIn('Europe/Paris', at), 0);
  assert.equal(dateIn('Nowhere/Land', at), '2026-12-27');
});
test('reminders only go to the services of browser makers', () => {
  assert.ok(isPushService('https://fcm.googleapis.com/fcm/send/abc'));
  assert.ok(isPushService('https://web.push.apple.com/abc'));
  for (const url of [
    'http://fcm.googleapis.com/x',
    'https://fcm.googleapis.com:8443/x',
    'https://fcm.googleapis.com.example.com/x',
    'https://127.0.0.1/x',
    'x',
  ])
    assert.ok(!isPushService(url), url);
});
test('a report remembers a few things, and only known situations', () => {
  const point = { name: 'Past', category: 'grammar' as const, detail: '' };
  const r = cleanReport(
    report({
      memory: [' Has a dog. ', '', 'b', 'c', 'd', 'e'],
      weakPoints: [{ ...point, situation: 'moon' }],
    }),
    messages,
    [],
  );
  assert.deepEqual(r.memory, ['Has a dog.', 'b', 'c', 'd']);
  assert.equal(r.weakPoints[0].situation, undefined);
});

test('the window that runs out first decides how much is left', () => {
  const now = Date.UTC(2026, 11, 27);
  const at = now / 1000 + 3600;
  const limits = (short: number, weekly: number) => ({
    rateLimits: {
      primary: { usedPercent: short, windowDurationMins: 300, resetsAt: at },
      secondary: { usedPercent: weekly, windowDurationMins: 10_080, resetsAt: at + 9 },
    },
  });
  assert.deepEqual(quotaFrom(limits(80, 3), now), { minutesLeft: 40, resetsAt: at * 1000 });
  assert.equal(quotaFrom(limits(0, 99), now)?.minutesLeft, 12);
  assert.equal(quotaFrom(limits(100, 3), now)?.minutesLeft, 0);
  assert.equal(quotaFrom({ ...limits(10, 3), ordinaryUsageAllowed: false }, now)?.minutesLeft, 0);
  // Already refilled since it was read.
  assert.equal(quotaFrom(limits(100, 0), now + 2 * 3_600_000)?.minutesLeft, 200);
  assert.equal(quotaFrom({}, now), null);
});
test('a week goes from Monday to Sunday, and never into the future', () => {
  assert.equal(mondayOf('2026-12-27'), '2026-12-21');
  assert.equal(mondayOf('2026-12-28'), '2026-12-28');
  assert.equal(addDays('2026-12-28', 6), '2027-01-03');
  assert.equal(weekAsked('2026-12-16', '2026-12-27'), '2026-12-14');
  for (const asked of ['2027-05-01', 'x', '2026-13-45', undefined])
    assert.equal(weekAsked(asked, '2026-12-27'), '2026-12-21');
});
test('a preparation keeps a known partner and a few phrases', () => {
  const phrase = { text: 'Let me check', meaning: '', example: '' };
  const brief = {
    title: ' Call ',
    situation: 'moon',
    goal: '',
    role: '',
    facts: [],
    questions: Array(9).fill({ text: 'Why?', advice: '' }),
    phrases: [{ ...phrase, text: ' ' }, ...Array(9).fill(phrase)],
  };
  const clean = cleanBrief(brief);
  assert.deepEqual(
    [clean.title, clean.situation, clean.questions.length, clean.phrases.length],
    ['Call', 'custom', 5, 6],
  );
  assert.equal(cleanBrief({ ...brief, situation: 'interview' }).situation, 'interview');
});
