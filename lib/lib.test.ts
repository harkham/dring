import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanLesson, isRight, proofLesson } from './answers.ts';
import { cleanBrief } from './briefs.ts';
import { cardsOf, nextStep, placed, used } from './cards.ts';
import { mayEnter, readConfig } from './config.ts';
import { diffWords } from './diff.ts';
import { parseLanguage } from './language.ts';
import { cleanTurns, type Figures, figuresOf, growthOf, paceOf, timer } from './pace.ts';
import { type Event, pointState } from './points.ts';
import { isPushService } from './push.ts';
import { quotaFrom } from './quota.ts';
import {
  type Appraisal,
  applyProof,
  assemble,
  type Findings,
  focusOf,
  ground,
  merge,
} from './report.ts';
import { cefrOf, countWords, overallScore, partnerLevel } from './score.ts';
import { goalFrom, type PointKey } from './syllabus.ts';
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
const appraisal = (patch: Partial<Appraisal> = {}): Appraisal => ({
  strengths: [],
  used: [],
  phrases: [],
  memory: [],
  criteria: [
    { key: 'grammar', score: 5, detail: '' },
    { key: 'vocabulary', score: 6, detail: '' },
  ],
  ...patch,
});
const fix = (said: string, better: string, point = 'none') => ({
  said,
  better,
  why: '',
  category: 'grammar' as const,
  point,
});
const uses = (point: string, ...quotes: string[]) => ({ point, quotes });
const found = (patch: Partial<Findings> = {}): Findings => ({
  corrections: [],
  used: [],
  strengths: [],
  ...patch,
});
const marked = (findings: Findings, known: PointKey[] = [], said: Message[] = messages) =>
  assemble(appraisal(), ground(findings, said), said, known);

const scored = (criteria: Report['criteria']) =>
  assemble(appraisal({ criteria }), found(), messages, []);

test('the score is weighted, and missing without grammar or vocabulary', () => {
  assert.equal(overallScore(marked(found())), 55);
  assert.equal(overallScore(scored([{ key: 'grammar', score: 5, detail: '' }])), null);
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
test('no score and no opinion on any point when the call is too short', () => {
  const short = [{ role: 'user' as const, text: "Hello, I'm fine." }];
  const r = marked(
    found({
      corrections: [fix("I'm fine", "I'm good", 'be-have')],
      used: [uses('articles', "I'm fine")],
    }),
    [],
    short,
  );
  assert.ok(r.criteria.every((c) => c.score === null));
  assert.deepEqual([r.weakPoints, r.used], [[], []]);
  assert.equal(countWords("Hello, I'm fine."), 3);
});
test('drops corrections that are made up, useless, repeated or about the partner', () => {
  const r = marked(
    found({
      corrections: [
        fix('I am working here since three years', 'I have been working here for three years'),
        fix('i am working here since three years', 'I have been working here for three years.'),
        fix('I like it very much', 'I like it, very much.'),
        fix('I have went there', 'I went there'),
        fix('How long have you been here', 'How long were you here'),
      ],
    }),
  );
  assert.deepEqual(
    r.corrections.map((c) => c.said),
    ['I am working here since three years'],
  );
});
test('the same words said wrong twice count twice, and a hesitation does not hide a mistake', () => {
  const said = [
    { role: 'user' as const, text: 'He go home. My work is... is start at six. He go.' },
  ];
  const { corrections } = ground(
    found({
      corrections: [
        ...Array.from({ length: 3 }, () => fix('he go', 'he goes')),
        fix('my work is start', 'my work starts'),
      ],
    }),
    said,
  );
  assert.equal(corrections.length, 3);
});
test('weak points are counted from the corrections, the most frequent first', () => {
  const r = marked(
    found({
      corrections: [
        fix('are really nice with me', 'are really nice to me', 'adjective-prepositions'),
        fix('I am working here', 'I have been working here', 'for-since'),
        fix('since three years', 'for three years', 'for-since'),
        fix('I like it', 'I love it', 'made-up'),
      ],
      used: [uses('for-since', 'for a long time', 'since three years')],
    }),
  );
  assert.deepEqual(r.weakPoints, [
    { key: 'for-since', times: 2, quotes: ['for a long time'], detail: '' },
    { key: 'adjective-prepositions', times: 1, quotes: [], detail: '' },
  ]);
  // One sentence of each point before the second one.
  assert.deepEqual(
    r.corrections.map((c) => c.point),
    ['for-since', 'adjective-prepositions', undefined, 'for-since'],
  );
});
test('both readings are put together, and only real extracts count', () => {
  const both = merge(
    {
      answers: [{ number: 1, corrections: [] }],
      right: [uses('linking-ideas', 'so I want to stay')],
    },
    appraisal({
      used: [
        uses('linking-ideas', 'So I want to stay.', 'because the people are really nice'),
        uses('ing-or-to', 'I want to stay'),
        uses('articles', 'an apple'),
      ],
    }),
  );
  assert.deepEqual(marked(both, ['ing-or-to']).used, [
    { key: 'ing-or-to', quotes: ['I want to stay'] },
    {
      key: 'linking-ideas',
      quotes: ['so I want to stay', 'because the people are really nice'],
    },
  ]);
});
test('the second reading drops, repairs, and moves a correction to its real point', () => {
  const draft = ground(
    found({
      corrections: [
        fix('since three years', 'since three years ago', 'time-prepositions'),
        fix('I like it very much', 'I like it a lot', 'much-many'),
      ],
      used: [uses('articles', 'a long time', 'the product')],
    }),
    messages,
  );
  const r = applyProof(draft, {
    corrections: [
      { ok: true, better: 'for three years', point: 'for-since' },
      { ok: false, better: '', point: 'none' },
    ],
    used: [{ wrong: ['A long time.'] }],
  });
  assert.deepEqual(r.corrections, [fix('since three years', 'for three years', 'for-since')]);
  assert.deepEqual(r.used, [uses('articles', 'the product')]);
  // An answer cut short changes nothing.
  assert.equal(applyProof(draft, { corrections: [], used: [] }).corrections.length, 2);
});
test('the priority is a habit, over all calls, and never a slip', () => {
  const r = marked(
    found({
      corrections: [
        fix('since three years', 'for three years', 'for-since'),
        fix('nice with me', 'nice to me', 'adjective-prepositions'),
      ],
    }),
  );
  assert.equal(focusOf(r, []), null);
  assert.equal(focusOf(r, [{ key: 'adjective-prepositions', times: 1 }]), 'adjective-prepositions');
});
test('the next level: what is left from below first, then what was never heard', () => {
  const goal = goalFrom('A2', [
    { id: 1, key: 'for-since', state: 'mastered' },
    { id: 2, key: 'modals', state: 'noticed' },
    { id: 3, key: 'articles', state: 'learning' },
    { id: 4, key: 'questions', state: 'noticed' },
    { id: 5, key: 'passive', state: 'learning' },
  ]);
  assert.deepEqual([goal.level, goal.ok], ['B1', 1]);
  assert.deepEqual(
    goal.steps.slice(0, 3).map((s) => [s.key, s.state]),
    [
      ['articles', 'work'],
      ['modals', 'work'],
      ['present-perfect', 'new'],
    ],
  );
  assert.equal(goal.steps.at(-1)?.key, 'for-since');
  assert.equal(goal.steps.length, goal.total + 1);
  assert.equal(goalFrom('C2', []).level, 'C1');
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
const day = 24 * 3_600_000;
const call = (at: number, times: number, right = 0): Event => ({ kind: 'talk', at, times, right });
test('a habit is only gone after good calls on different days', () => {
  const lesson = (at: number, score: number): Event => ({ kind: 'lesson', at, score });
  assert.equal(pointState([call(1, 2), lesson(2, 0.5)]), 'learning');
  assert.equal(pointState([lesson(2, 0.9), call(1, 2)]), 'to_check');
  assert.equal(pointState([call(1, 2), lesson(2, 0.9), call(3, 0, 2)]), 'to_check');
  assert.equal(pointState([call(1, 2), call(2, 0, 2), call(3, 0, 2)]), 'to_check');
  assert.equal(pointState([call(1, 2), call(2, 0, 2), call(2 + day, 0, 3)]), 'mastered');
  assert.equal(pointState([call(1, 2), call(2, 0, 2), call(2 + day, 2, 3)]), 'learning');
  // Once in a call proves little, but it adds up; a single slip among many is fine.
  assert.equal(pointState([call(1, 2), call(2, 0, 1)]), 'learning');
  assert.equal(pointState([call(1, 2), call(2, 0, 1), call(2 + day, 0, 1)]), 'to_check');
  assert.equal(
    pointState([call(1, 2), call(2, 0, 1), call(3, 0, 1), call(day * 2, 0, 1)]),
    'mastered',
  );
  assert.equal(pointState([call(1, 2), call(2, 1, 6), call(2 + day, 0, 2)]), 'mastered');
});
test('one mistake is a slip, two are a habit', () => {
  assert.equal(pointState([call(1, 1)]), 'noticed');
  assert.equal(pointState([call(1, 1), call(2, 1)]), 'learning');
  assert.equal(pointState([call(1, 1), call(2, 0, 2)]), 'mastered');
  assert.equal(pointState([call(1, 0, 1)]), 'mastered');
});
test('the pace leaves out silences that are not hesitation', () => {
  const done = (role: string, start_ms: number, end_ms: number, transcript = 'one two three') => ({
    type: 'turn.done',
    turn: { role, start_ms, end_ms, transcript },
  });
  const t = timer();
  assert.equal(t.hear(done('assistant', 0, 1000)), null);
  assert.deepEqual(t.hear(done('user', 2200, 3200)), { delay: 1200, ms: 1000, words: 3 });
  // Two answers in a row: nobody had asked anything before the second one.
  assert.equal(t.hear(done('user', 9000, 9800))?.delay, null);
  t.hear(done('assistant', 10_000, 11_000));
  t.cut();
  assert.equal(t.hear(done('user', 60_000, 61_000))?.delay, null);
  assert.equal(t.hear({ type: 'turn.created' }), null);
});
test('the pace needs enough speech, and refuses what no one could say', () => {
  const turn = { delay: 1000, ms: 10_000, words: 20 };
  assert.deepEqual(paceOf([turn, { ...turn, delay: 3000 }, { ...turn, delay: 1500 }]), {
    delay: 1.5,
    speed: 120,
  });
  assert.equal(paceOf([turn, turn]), null);
  assert.deepEqual(
    cleanTurns([turn, { ms: 1000, words: 900 }, null, { ...turn, delay: -4 }]).map((x) => x.delay),
    [1000, null],
  );
  assert.deepEqual(cleanTurns('x'), []);
});
test('progress compares the first calls with the last ones', () => {
  const of = (mistakes: number, speed: number | null): Figures => ({
    mistakes,
    length: 10,
    delay: null,
    speed,
  });
  assert.equal(growthOf([of(9, 80)]), null);
  assert.deepEqual(growthOf([of(9, null), of(7, 80), of(3, 100), of(4, 110)]), {
    before: of(8, 80),
    now: of(3.5, 105),
  });
  assert.equal(figuresOf(messages, 3, null).length, countWords(long));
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
  const five = [ok, ok, ok, ok, { ...ok, sentence: 'I _____' }];
  const cleaned = cleanLesson(lesson([...bad, ...five]), () => 0);
  assert.equal(cleaned.exercises.length, 5);
  assert.equal(cleaned.exercises[4].sentence, 'I ___');
  assert.deepEqual([...cleaned.exercises[0].options].sort(), ['am', 'are', 'is']);
  assert.throws(() => cleanLesson(lesson([ok, ...bad])));
});
test('a lesson loses the questions that a second reader answers differently', () => {
  const choice = exercise({ type: 'choice', options: ['for', 'since', 'in'], answers: ['for'] });
  const gap = exercise({ type: 'gap', sentence: 'I ___ here (be).', answers: ['have been'] });
  const speak = exercise({ type: 'speak', answers: ['I’ve been here', 'I am here since'] });
  const rule = { title: '', text: '', examples: [] };
  const content = {
    rules: [rule, { ...rule, title: 'false' }, { ...rule, title: 'unclear' }],
    exercises: [choice, choice, gap, gap, speak, speak],
  } as unknown as LessonContent;
  const solutions = [
    ['For'],
    ['for', 'in'],
    ["I've been here", 'was'],
    ['am'],
    ["I've been here."],
    [],
  ].map((right) => ({ right }));
  const read = proofLesson(content, {
    rules: [
      { verdict: 'keep', text: null },
      { verdict: 'drop', text: null },
      { verdict: 'rewrite', text: 'Clear.' },
    ],
    solutions,
  });
  assert.deepEqual(
    read.rules.map((r) => [r.title, r.text]),
    [
      ['', ''],
      ['unclear', 'Clear.'],
    ],
  );
  assert.deepEqual(
    read.exercises.map((e) => [e.type, e.answers]),
    [
      ['choice', ['for']],
      ['gap', ['have been', 'was']],
      ['speak', ['I’ve been here']],
    ],
  );
  assert.equal(proofLesson(content, { rules: [], solutions: [] }).exercises.length, 6);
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
    scored([
      { key: 'grammar', score: speak, detail: '' },
      { key: 'vocabulary', score: speak, detail: '' },
      { key: 'comprehension', score: hear, detail: '' },
    ]);
  assert.equal(partnerLevel([]), null);
  assert.equal(partnerLevel([null, scored([])]), null);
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
test('a report gives a few cards, first those that no lesson will take care of', () => {
  const { corrections: _, ...rest } = marked(found());
  const cards = cardsOf(
    {
      ...rest,
      corrections: ['a', 'b', 'c', 'd', 'e', 'f'].map((s) => ({
        ...fix(s, `${s}!`),
        point: s < 'c' ? ('articles' as const) : undefined,
      })),
      phrases: ['p', 'q'].map((text) => ({ text, meaning: 'm', example: 'e' })),
    },
    ['articles'],
  );
  assert.deepEqual(
    cards.map((c) => c.back),
    ['c!', 'd!', 'e!', 'f!', 'a!', 'p', 'q'],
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
    { id: 1, key: 'past-simple' as const, state: 'learning' as const, situation: 'chat' as const },
    { id: 2, key: 'articles' as const, state: 'to_check' as const, situation: null },
    { id: 3, key: 'questions' as const, state: 'mastered' as const, situation: null },
    { id: 4, key: 'modals' as const, state: 'noticed' as const, situation: null },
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
test('a report remembers a few things', () => {
  const memory = [' Has a dog. ', '', 'b', 'c', 'd', 'e'];
  const r = assemble(appraisal({ memory }), found(), messages, []);
  assert.deepEqual(r.memory, ['Has a dog.', 'b', 'c', 'd']);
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
