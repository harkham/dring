import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { normalizeAnswer } from './answers.ts';
import { cardsOf, nextStep, placed, used } from './cards.ts';
import { dataDir } from './config.ts';
import type { Language } from './language.ts';
import { cleanTurns, type Figures, figuresOf, growthOf, paceOf, type Turn } from './pace.ts';
import { byPriority, type Event, isGood, isHabit, pointState } from './points.ts';
import { normalize } from './report.ts';
import { countWords, overallScore, partnerLevel } from './score.ts';
import {
  CUSTOM,
  INTRO,
  PRACTICE,
  partnerOf,
  type SituationId,
  situationFor,
  situations,
} from './situations.ts';
import { isPointKey, type PointKey } from './syllabus.ts';
import { dateIn, pickToday } from './today.ts';
import { mergeTurns } from './turns.ts';
import type {
  Brief,
  BriefView,
  Card,
  Fix,
  Lesson,
  LessonView,
  Level,
  Message,
  Miss,
  Mode,
  Point,
  Replay,
  Report,
  Scene,
  Step,
  Talk,
  TalkView,
} from './types.ts';
import { addDays, mondayOf, type Week } from './week.ts';
import type { Words } from './words/en.ts';

function open() {
  const db = new DatabaseSync(join(dataDir(), 'dring.db'));
  const has = (table: string, column: string) =>
    !!db.prepare(`SELECT 1 FROM pragma_table_info('${table}') WHERE name=?`).get(column);
  // Until 0.4, points had free names, which cannot be matched with the list of lib/syllabus.ts. They start over.
  if (has('points', 'name'))
    db.exec(
      'DROP TABLE attempts; DROP TABLE lessons; DROP TABLE observations; UPDATE talks SET pointId=NULL; DROP TABLE points',
    );
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS points (
      id INTEGER PRIMARY KEY, userId TEXT NOT NULL, key TEXT NOT NULL, createdAt INTEGER NOT NULL,
      UNIQUE (userId, key)
    );
    CREATE TABLE IF NOT EXISTS talks (
      id TEXT PRIMARY KEY, userId TEXT NOT NULL, createdAt INTEGER NOT NULL, situation TEXT NOT NULL, topic TEXT NOT NULL,
      level TEXT NOT NULL, minutes INTEGER NOT NULL, correction TEXT NOT NULL,
      pointId INTEGER REFERENCES points(id) ON DELETE SET NULL,
      status TEXT NOT NULL, error TEXT, report TEXT, spentMs INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY, talkId TEXT NOT NULL REFERENCES talks(id) ON DELETE CASCADE, role TEXT NOT NULL, text TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS observations (
      talkId TEXT NOT NULL REFERENCES talks(id) ON DELETE CASCADE, pointId INTEGER NOT NULL REFERENCES points(id) ON DELETE CASCADE,
      times INTEGER NOT NULL, right INTEGER NOT NULL, note TEXT NOT NULL, PRIMARY KEY (talkId, pointId)
    );
    CREATE TABLE IF NOT EXISTS lessons (
      id TEXT PRIMARY KEY, pointId INTEGER NOT NULL REFERENCES points(id) ON DELETE CASCADE,
      createdAt INTEGER NOT NULL, status TEXT NOT NULL, error TEXT, content TEXT
    );
    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY, lessonId TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      at INTEGER NOT NULL, good INTEGER NOT NULL, total INTEGER NOT NULL, missed TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (userId TEXT PRIMARY KEY, level TEXT);
    CREATE TABLE IF NOT EXISTS cards (
      id INTEGER PRIMARY KEY, userId TEXT NOT NULL, talkId TEXT NOT NULL REFERENCES talks(id) ON DELETE CASCADE,
      key TEXT NOT NULL, kind TEXT NOT NULL, front TEXT NOT NULL, back TEXT NOT NULL, note TEXT NOT NULL,
      step INTEGER NOT NULL DEFAULT 0, dueAt INTEGER, UNIQUE (userId, key)
    );
    CREATE TABLE IF NOT EXISTS scenes (
      id INTEGER PRIMARY KEY, userId TEXT NOT NULL, name TEXT NOT NULL, topic TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reminders (
      endpoint TEXT PRIMARY KEY, userId TEXT NOT NULL, subscription TEXT NOT NULL, hour INTEGER NOT NULL,
      timeZone TEXT NOT NULL, language TEXT NOT NULL, lastDay TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS briefs (
      id TEXT PRIMARY KEY, userId TEXT NOT NULL, createdAt INTEGER NOT NULL, status TEXT NOT NULL, error TEXT,
      source TEXT NOT NULL, content TEXT
    );
    CREATE INDEX IF NOT EXISTS talks_user ON talks(userId);
    CREATE INDEX IF NOT EXISTS points_user ON points(userId);
  `);
  // Columns added after the first versions.
  const add = (table: string, column: string, type: string) => {
    if (!has(table, column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  };
  add('talks', 'replayOf', 'TEXT REFERENCES talks(id) ON DELETE CASCADE');
  add('talks', 'replay', 'TEXT');
  add('talks', 'mode', "TEXT NOT NULL DEFAULT 'talk'");
  add('talks', 'briefId', 'TEXT REFERENCES briefs(id) ON DELETE SET NULL');
  add('cards', 'knownAt', 'INTEGER');
  add('talks', 'pace', "TEXT NOT NULL DEFAULT '[]'");
  // Until 0.5, a point used correctly was only written down when it came out right twice.
  if (!has('observations', 'right')) {
    add('observations', 'right', 'INTEGER NOT NULL DEFAULT 0');
    db.exec('UPDATE observations SET right=2 WHERE times=0');
  }
  return db;
}

// Kept on globalThis to survive hot reloading.
const store = globalThis as unknown as { dringDb?: DatabaseSync };
export const db = () => (store.dringDb ??= open());

/** Gives this person what was done before accounts existed. */
export function adoptLocalData(userId: string) {
  for (const table of ['talks', 'points', 'cards', 'scenes', 'reminders', 'briefs'])
    db().prepare(`UPDATE ${table} SET userId=? WHERE userId='local'`).run(userId);
  db().prepare("UPDATE OR REPLACE settings SET userId=? WHERE userId='local'").run(userId);
}

/* Level */

/** The level at which partners speak to this person: the one observed, or else the one they gave. Null before the first call. */
export function levelOf(userId: string): Level | null {
  return (
    partnerLevel(listTalks(userId).map((t) => t.report)) ??
    (db().prepare('SELECT level FROM settings WHERE userId=?').get(userId)?.level as
      | Level
      | undefined) ??
    null
  );
}

export function setLevel(userId: string, level: Level) {
  db()
    .prepare(
      'INSERT INTO settings (userId, level) VALUES (?,?) ON CONFLICT(userId) DO UPDATE SET level=excluded.level',
    )
    .run(userId, level);
}

/* Calls */

/** Reports written before the list of points have none: what they named freely is left out. */
function parseReport(json: string): Report {
  const report = JSON.parse(json);
  return {
    ...report,
    weakPoints: report.weakPoints
      .filter((p: { key?: string }) => isPointKey(p.key))
      .map((p: object) => ({ quotes: [], ...p })),
    used: report.used ?? [],
    focus: report.focus ?? null,
  };
}

const parseTalk = (row: Record<string, unknown>) =>
  ({
    ...row,
    report: row.report ? parseReport(row.report as string) : null,
    replay: row.replay ? JSON.parse(row.replay as string) : null,
    pace: JSON.parse(row.pace as string),
  }) as Talk;

export function createTalk(
  t: Pick<
    Talk,
    'userId' | 'situation' | 'topic' | 'level' | 'minutes' | 'correction' | 'pointId'
  > & { replayOf?: string; mode?: Mode; briefId?: string | null },
) {
  const id = crypto.randomUUID();
  db()
    .prepare(
      "INSERT INTO talks (id, userId, createdAt, situation, topic, level, minutes, correction, pointId, replayOf, mode, briefId, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'ready')",
    )
    .run(
      id,
      t.userId,
      Date.now(),
      t.situation,
      t.topic,
      t.level,
      t.minutes,
      t.correction,
      t.pointId,
      t.replayOf ?? null,
      t.mode ?? 'talk',
      t.briefId ?? null,
    );
  return id;
}

export function getTalk(id: string) {
  const row = db().prepare('SELECT * FROM talks WHERE id=?').get(id);
  return row ? parseTalk(row) : null;
}

export const listTalks = (userId: string) =>
  db()
    .prepare('SELECT * FROM talks WHERE userId=? ORDER BY createdAt DESC')
    .all(userId)
    .map(parseTalk);

export function setTalkStatus(id: string, status: Talk['status'], error: string | null = null) {
  db().prepare('UPDATE talks SET status=?, error=? WHERE id=?').run(status, error, id);
}

export function addSpentTime(id: string, ms: number) {
  db().prepare('UPDATE talks SET spentMs = spentMs + ? WHERE id=?').run(Math.round(ms), id);
}

export function addTurns(id: string, sent: unknown) {
  const turns = cleanTurns(sent);
  const before = turns.length && getTalk(id)?.pace;
  if (!before || before.length > 400) return;
  db()
    .prepare('UPDATE talks SET pace=? WHERE id=?')
    .run(JSON.stringify([...before, ...turns] satisfies Turn[]), id);
}

export function deleteTalk(id: string) {
  db().prepare('DELETE FROM talks WHERE id=?').run(id);
  // A point that no call supports any more disappears, unless it already has a lesson.
  db().exec(
    'DELETE FROM points WHERE id NOT IN (SELECT pointId FROM observations) AND id NOT IN (SELECT pointId FROM lessons)',
  );
}

export function addMessage(id: string, role: Message['role'], text: string) {
  db()
    .prepare('INSERT INTO messages (talkId, role, text) SELECT id, ?, ? FROM talks WHERE id=?')
    .run(role, text, id);
}

export const getMessages = (id: string) =>
  mergeTurns(
    db().prepare('SELECT role, text FROM messages WHERE talkId=? ORDER BY id').all(id) as Message[],
  );

/** Saves the report and what it says about each point, all at once. */
export function saveReport(id: string, report: Report) {
  const d = db();
  d.exec('BEGIN IMMEDIATE');
  try {
    const userId = d.prepare('SELECT userId FROM talks WHERE id=?').get(id)?.userId as
      | string
      | undefined;
    if (!userId) return void d.exec('ROLLBACK');
    d.prepare("UPDATE talks SET report=?, status='done', error=NULL WHERE id=?").run(
      JSON.stringify(report),
      id,
    );
    d.prepare('DELETE FROM observations WHERE talkId=?').run(id);
    const pointId = (key: PointKey) =>
      d
        .prepare(
          'INSERT INTO points (userId, key, createdAt) VALUES (?,?,?) ON CONFLICT(userId, key) DO UPDATE SET key=excluded.key RETURNING id',
        )
        .get(userId, key, Date.now())!.id as number;
    const observe = d.prepare(
      'INSERT INTO observations (talkId, pointId, times, right, note) VALUES (?,?,?,?,?)',
    );
    for (const p of report.weakPoints)
      observe.run(id, pointId(p.key), p.times, p.quotes.length, p.detail);
    for (const p of report.used) observe.run(id, pointId(p.key), 0, p.quotes.length, '');
    const now = Date.now();
    // A phrase used in a real call counts as a successful review.
    const messages = getMessages(id);
    for (const c of dueCards(userId, now))
      if (c.kind === 'phrase' && used(c.back, messages)) gradeCard(c.id, true, now);
    const { dueAt } = nextStep(-1, true, now);
    // The same mistake again: its sentence starts over.
    const keep = d.prepare(
      'INSERT INTO cards (userId, talkId, key, kind, front, back, note, dueAt) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(userId, key) DO UPDATE SET step=0, dueAt=excluded.dueAt',
    );
    const habits = listPoints(userId).flatMap((p) => (p.state === 'noticed' ? [] : [p.key]));
    for (const c of cardsOf(report, habits))
      keep.run(userId, id, normalizeAnswer(c.back), c.kind, c.front, c.back, c.note, dueAt);
    d.exec('COMMIT');
  } catch (e) {
    d.exec('ROLLBACK');
    throw e;
  }
}

export function saveReplay(id: string, replay: Replay) {
  db()
    .prepare("UPDATE talks SET replay=?, status='done', error=NULL WHERE id=?")
    .run(JSON.stringify(replay), id);
}

/* What the partners remember */

/** What this partner knows from earlier calls, the most recent first. A subject of one's own is its own story. */
export const memoriesOf = (talk: Talk) =>
  listTalks(talk.userId)
    .filter(
      (t) =>
        t.id !== talk.id &&
        t.createdAt < talk.createdAt &&
        partnerOf(t.situation).name === partnerOf(talk.situation).name &&
        // A rehearsal is a world of its own.
        t.briefId === talk.briefId &&
        (talk.situation !== CUSTOM || t.topic === talk.topic),
    )
    .flatMap((t) => (t.report?.memory ?? []).map((text) => ({ at: t.createdAt, text })))
    .slice(0, 12);

export function forget(talk: Talk, text: string) {
  if (!talk.report) return;
  const memory = (talk.report.memory ?? []).filter((m) => m !== text);
  db()
    .prepare('UPDATE talks SET report=? WHERE id=?')
    .run(JSON.stringify({ ...talk.report, memory }), talk.id);
}

/* Sentences to review */

/** The least known first: they are the ones that fade fastest. */
export const dueCards = (userId: string, now = Date.now()) =>
  db()
    .prepare(
      'SELECT id, kind, front, back, note FROM cards WHERE userId=? AND dueAt<=? ORDER BY step, dueAt',
    )
    .all(userId, now)
    .map((c) => ({ ...c })) as Card[];

export const nextReview = (userId: string) =>
  db().prepare('SELECT MIN(dueAt) AS at FROM cards WHERE userId=?').get(userId)?.at as
    | number
    | null;

export const ownerOfCard = (id: number) =>
  (db().prepare('SELECT userId FROM cards WHERE id=?').get(id)?.userId as string | undefined) ??
  null;

export function gradeCard(id: number, right: boolean, now = Date.now()) {
  const card = db().prepare('SELECT step FROM cards WHERE id=?').get(id);
  if (!card) return;
  const { step, dueAt } = nextStep(card.step as number, right, now);
  db()
    .prepare('UPDATE cards SET step=?, dueAt=?, knownAt=? WHERE id=?')
    .run(step, dueAt, right ? now : null, id);
}

/** Phrases the partners can bring into the conversation. */
export const phrasesToUse = (userId: string) =>
  db()
    .prepare(
      "SELECT back FROM cards WHERE userId=? AND kind='phrase' AND dueAt IS NOT NULL ORDER BY dueAt LIMIT 4",
    )
    .all(userId)
    .map((c) => c.back as string);

/* Scenes of one's own */

export const listScenes = (userId: string) =>
  db()
    .prepare('SELECT id, name, topic FROM scenes WHERE userId=? ORDER BY name')
    .all(userId)
    .map((s) => ({ ...s })) as Scene[];

export const addScene = (userId: string, name: string, topic: string) =>
  Number(
    db().prepare('INSERT INTO scenes (userId, name, topic) VALUES (?,?,?)').run(userId, name, topic)
      .lastInsertRowid,
  );

export const deleteScene = (userId: string, id: number) =>
  db().prepare('DELETE FROM scenes WHERE id=? AND userId=?').run(id, userId);

/* Real conversations to prepare */

const parseBrief = (row: Record<string, unknown>) =>
  ({ ...row, content: row.content ? JSON.parse(row.content as string) : null }) as Brief;

export function createBrief(userId: string, source: string) {
  const id = crypto.randomUUID();
  db()
    .prepare(
      "INSERT INTO briefs (id, userId, createdAt, status, source) VALUES (?,?,?,'writing',?)",
    )
    .run(id, userId, Date.now(), source);
  return id;
}

export function getBrief(id: string) {
  const row = db().prepare('SELECT * FROM briefs WHERE id=?').get(id);
  return row ? parseBrief(row) : null;
}

export const listBriefs = (userId: string) =>
  db()
    .prepare('SELECT * FROM briefs WHERE userId=? ORDER BY createdAt DESC')
    .all(userId)
    .map(parseBrief);

/** What was pasted can be private: it goes away as soon as it is no longer needed. */
export function updateBrief(
  id: string,
  { status, error, content }: Pick<Brief, 'status'> & Partial<Pick<Brief, 'error' | 'content'>>,
) {
  db()
    .prepare(
      "UPDATE briefs SET status=?, error=?, content=?, source=CASE WHEN ?='ready' THEN '' ELSE source END WHERE id=?",
    )
    .run(status, error ?? null, content ? JSON.stringify(content) : null, status, id);
}

export const deleteBrief = (id: string) => db().prepare('DELETE FROM briefs WHERE id=?').run(id);

export const toBriefView = ({ source: _, userId: __, ...rest }: Brief): BriefView => rest;

/* Reminders */

export type Reminder = {
  endpoint: string;
  userId: string;
  subscription: string;
  hour: number;
  timeZone: string;
  language: Language;
  lastDay: string;
};
export const listReminders = () => db().prepare('SELECT * FROM reminders').all() as Reminder[];

export function saveReminder(r: Omit<Reminder, 'lastDay'>) {
  db()
    .prepare(
      'INSERT INTO reminders (endpoint, userId, subscription, hour, timeZone, language) VALUES (?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET userId=excluded.userId, subscription=excluded.subscription, hour=excluded.hour, timeZone=excluded.timeZone, language=excluded.language',
    )
    .run(r.endpoint, r.userId, r.subscription, r.hour, r.timeZone, r.language);
}
export const markReminded = (endpoint: string, day: string) =>
  db().prepare('UPDATE reminders SET lastDay=? WHERE endpoint=?').run(day, endpoint);
export const deleteReminder = (endpoint: string) =>
  db().prepare('DELETE FROM reminders WHERE endpoint=?').run(endpoint);

/* The call of the day */

const calledOn = (t: Talk, date: string, timeZone: string | undefined) =>
  t.spentMs > 0 && !t.replayOf && dateIn(timeZone, t.createdAt) === date;

/** Someone not called yet, or else the one called the longest ago. */
export function callOfTheDay(userId: string, timeZone: string | undefined, now = Date.now()) {
  const talks = listTalks(userId);
  const date = dateIn(timeZone, now);
  const lastCall = (id: string) => talks.find((t) => t.situation === id)?.createdAt ?? 0;
  const oldest = situations.reduce((a, b) => (lastCall(b.id) < lastCall(a.id) ? b : a)).id;
  return {
    ...pickToday(date, listPoints(userId), oldest),
    done: talks.some((t) => calledOn(t, date, timeZone)),
  };
}

/* The week */

export function weekOf(userId: string, monday: string, timeZone: string | undefined): Week {
  const next = addDays(monday, 7);
  const inWeek = (at: number) => {
    const date = dateIn(timeZone, at);
    return date >= monday && date < next;
  };
  const talks = listTalks(userId).map((t) => ({ ...t, date: dateIn(timeZone, t.createdAt) }));
  const spent = (from: string, to: string) =>
    Math.round(
      talks.reduce((ms, t) => ms + (t.date >= from && t.date < to ? t.spentMs : 0), 0) / 60_000,
    );
  const seen = db()
    .prepare(
      'SELECT p.id, p.key, o.times, t.createdAt AS at FROM observations o JOIN talks t ON t.id = o.talkId JOIN points p ON p.id = o.pointId WHERE p.userId=?',
    )
    .all(userId) as { id: number; key: PointKey; times: number; at: number }[];
  const mastered = new Set(
    listPoints(userId)
      .filter((p) => p.state === 'mastered' && isHabit(p))
      .map((p) => p.id),
  );
  const wrong = seen.filter((o) => o.times && dateIn(timeZone, o.at) < next);
  const returning = [...new Set(wrong.filter((o) => inWeek(o.at)).map((o) => o.id))]
    .filter((id) => !mastered.has(id))
    .map((id) => {
      const mine = wrong.filter((o) => o.id === id);
      return { id, key: mine[0].key, times: mine.length };
    })
    .filter((p) => p.times > 1)
    .sort((a, b) => b.times - a.times)[0];
  return {
    days: [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const date = addDays(monday, i);
      return { date, minutes: spent(date, addDays(date, 1)) };
    }),
    minutes: spent(monday, next),
    before: spent(addDays(monday, -7), monday),
    calls: talks.filter((t) => t.date >= monday && t.date < next && t.spentMs > 0).length,
    learnt: db()
      .prepare(
        'SELECT back, knownAt FROM cards WHERE userId=? AND knownAt IS NOT NULL ORDER BY step DESC, knownAt DESC',
      )
      .all(userId)
      .filter((c) => inWeek(c.knownAt as number))
      .map((c) => c.back as string),
    solved: [
      ...new Set(
        seen.filter((o) => !o.times && mastered.has(o.id) && inWeek(o.at)).map((o) => o.key),
      ),
    ],
    returning: returning ?? null,
  };
}

/** On the first days of a week, before any new call: the Monday of the week that has just ended. */
export function weekToReview(userId: string, timeZone: string | undefined, now = Date.now()) {
  const today = dateIn(timeZone, now);
  const monday = mondayOf(today);
  if (today > addDays(monday, 1)) return null;
  const days = listTalks(userId)
    .filter((t) => t.spentMs > 0)
    .map((t) => dateIn(timeZone, t.createdAt));
  const before = addDays(monday, -7);
  return days.some((d) => d >= monday) || !days.some((d) => d >= before) ? null : before;
}

/* Points */

type Seen = { times: number; right: number; note: string; at: number; talkId: string };
const observationsOf = (pointId: number) =>
  db()
    .prepare(
      'SELECT o.times, o.right, o.note, o.talkId, t.createdAt AS at FROM observations o JOIN talks t ON t.id = o.talkId WHERE o.pointId=? ORDER BY t.createdAt DESC',
    )
    .all(pointId) as Seen[];
type Attempt = { lessonId: string; at: number; good: number; total: number; missed: string };
const attemptsOn = (pointId: number) =>
  db()
    .prepare(
      'SELECT a.lessonId, a.at, a.good, a.total, a.missed FROM attempts a JOIN lessons l ON l.id = a.lessonId WHERE l.pointId=? ORDER BY a.at DESC',
    )
    .all(pointId) as Attempt[];

/** Everything heard in the calls, right or wrong. "seen" is 0 for the points that never caused any trouble. */
export function listPoints(userId: string): Point[] {
  const rows = db().prepare('SELECT id, key, createdAt FROM points WHERE userId=?').all(userId) as {
    id: number;
    key: PointKey;
    createdAt: number;
  }[];
  return rows
    .map((p) => {
      const seen = observationsOf(p.id);
      const events: Event[] = [
        ...seen.map(({ at, times, right }) => ({ kind: 'talk' as const, at, times, right })),
        ...attemptsOn(p.id).map((a) => ({
          kind: 'lesson' as const,
          at: a.at,
          score: a.good / a.total,
        })),
      ];
      const lesson = db()
        .prepare(
          'SELECT id, status, (SELECT MAX(1.0 * good / total) FROM attempts WHERE lessonId = lessons.id) AS best FROM lessons WHERE pointId=? ORDER BY createdAt DESC LIMIT 1',
        )
        .get(p.id);
      const wrong = seen.filter((o) => o.times);
      return {
        id: p.id,
        key: p.key,
        state: pointState(events),
        latest: wrong[0]?.note ?? '',
        seen: wrong.length,
        times: wrong.reduce((n, o) => n + o.times, 0),
        lastSeen: wrong[0]?.at ?? p.createdAt,
        // A plain copy: React refuses SQLite rows, which have no prototype.
        lesson: lesson ? ({ ...lesson } as unknown as Point['lesson']) : null,
        record: seen.map(({ at, times, right }) => ({ at, times, right })).reverse(),
        situation: situationFor(p.key),
      };
    })
    .sort(byPriority);
}

/** What happened to a point since it was first heard, the most recent first. */
export function journeyOf(point: Pick<Point, 'id' | 'key'>, words: Words): Step[] {
  const calls = observationsOf(point.id).flatMap(({ talkId, at, times, right }): Step[] => {
    const talk = getTalk(talkId);
    if (!talk?.report) return [];
    return [
      {
        kind: 'call',
        at,
        talkId,
        title: titleOf(talk, words),
        partner: partnerOf(talk.situation),
        fixes: talk.report.corrections.filter((c) => c.point === point.key),
        quotes:
          [...talk.report.used, ...talk.report.weakPoints].find((u) => u.key === point.key)
            ?.quotes ?? [],
        times,
        right,
        good: isGood({ times, right }),
      },
    ];
  });
  const lessons = attemptsOn(point.id).map(
    ({ lessonId, at, good, total }): Step => ({ kind: 'lesson', lessonId, at, good, total }),
  );
  return [...calls, ...lessons].sort((a, b) => b.at - a.at);
}

/** Who owns this point, and therefore its lessons. */
export const ownerOfPoint = (id: number) =>
  (db().prepare('SELECT userId FROM points WHERE id=?').get(id)?.userId as string | undefined) ??
  null;
export function getPoint(id: number) {
  const owner = ownerOfPoint(id);
  return owner === null ? null : (listPoints(owner).find((p) => p.id === id) ?? null);
}
export const pointNotes = (id: number) =>
  observationsOf(id)
    .flatMap((o) => o.note || [])
    .slice(0, 5);

/** The learner's own sentences on this point, the most recent first. */
export function pointFixes(id: number): Fix[] {
  const key = getPoint(id)?.key;
  return observationsOf(id)
    .flatMap((o) => getTalk(o.talkId)?.report?.corrections ?? [])
    .filter((c) => c.point === key)
    .slice(0, 8);
}

/** The questions missed the last time a lesson on this point was played. */
export const lastMissed = (id: number): Miss[] =>
  JSON.parse(attemptsOn(id)[0]?.missed ?? '[]') as Miss[];

/* Lessons */

const parseLesson = (row: Record<string, unknown>) =>
  ({ ...row, content: row.content ? JSON.parse(row.content as string) : null }) as Lesson;

export function createLesson(pointId: number) {
  const id = crypto.randomUUID();
  db()
    .prepare("INSERT INTO lessons (id, pointId, createdAt, status) VALUES (?,?,?,'writing')")
    .run(id, pointId, Date.now());
  return id;
}

export function getLesson(id: string) {
  const row = db().prepare('SELECT * FROM lessons WHERE id=?').get(id);
  return row ? parseLesson(row) : null;
}

export const lessonsOf = (pointId: number) =>
  db()
    .prepare('SELECT * FROM lessons WHERE pointId=? ORDER BY createdAt DESC')
    .all(pointId)
    .map(parseLesson);

export function updateLesson(
  id: string,
  patch: Pick<Lesson, 'status'> & Partial<Pick<Lesson, 'error' | 'content'>>,
) {
  db()
    .prepare('UPDATE lessons SET status=?, error=?, content=? WHERE id=?')
    .run(
      patch.status,
      patch.error ?? null,
      patch.content ? JSON.stringify(patch.content) : null,
      id,
    );
}

export function addAttempt(lessonId: string, total: number, missed: Miss[]) {
  db()
    .prepare('INSERT INTO attempts (lessonId, at, good, total, missed) VALUES (?,?,?,?,?)')
    .run(lessonId, Date.now(), total - missed.length, total, JSON.stringify(missed));
}

export function toLessonView(lesson: Lesson): LessonView {
  const attempts = db()
    .prepare('SELECT good, total, at FROM attempts WHERE lessonId=? ORDER BY at')
    .all(lesson.id) as LessonView['attempts'];
  return {
    ...lesson,
    point: getPoint(lesson.pointId)!.key,
    fixes: pointFixes(lesson.pointId).slice(0, 4),
    attempts: attempts.map((a) => ({ ...a })),
  };
}

/* A scene played again */

/** What the learner prepared to say, or what they are trying to say better. */
export function toSay(talk: Talk): { text: string; heard: (messages: Message[]) => boolean }[] {
  if (talk.replayOf)
    return targetsOf(talk).map(({ said, better }) => ({
      text: better,
      heard: (messages) => placed(said, better, messages),
    }));
  const brief = talk.briefId ? getBrief(talk.briefId) : null;
  return (brief?.content?.phrases ?? []).map(({ text }) => ({
    text,
    heard: (messages) => used(text, messages),
  }));
}

/** The sentences to place this time, with the question that led to each of them. */
export function targetsOf(talk: Talk) {
  const before = talk.replayOf ? getTalk(talk.replayOf) : null;
  const messages = before ? getMessages(before.id) : [];
  return (before?.report?.corrections ?? []).slice(0, 4).map(({ said, better }) => {
    const at = messages.findIndex(
      (m) => m.role === 'user' && normalize(m.text).includes(normalize(said)),
    );
    return { said, better, question: at > 0 ? messages[at - 1].text : '' };
  });
}

/* What the browser sees */

export function titleOf(t: Talk, words: Words) {
  if (t.situation === PRACTICE) {
    const point = t.pointId && db().prepare('SELECT key FROM points WHERE id=?').get(t.pointId);
    return point ? words.points[point.key as PointKey] : words.situations.practice.title;
  }
  if (t.situation === INTRO) return words.situations.intro.title;
  const brief = t.briefId ? getBrief(t.briefId) : null;
  if (brief?.content) return brief.content.title;
  if (t.mode === 'listen' && t.situation !== CUSTOM)
    return words.call.story(partnerOf(t.situation).name);
  if (t.situation === CUSTOM) return t.topic.split('\n')[0].slice(0, 90);
  return words.situations[t.situation as SituationId]?.title ?? words.call.title;
}

/** What was counted in the scored conversations, the oldest first. Stories and scenes known in advance are left out. */
const figured = (userId: string): { at: number; figures: Figures }[] =>
  listTalks(userId)
    .filter((t) => t.mode === 'talk' && !t.replayOf && overallScore(t.report) !== null)
    .map((t) => ({
      at: t.createdAt,
      figures: figuresOf(getMessages(t.id), t.report!.corrections.length, paceOf(t.pace)),
    }))
    .reverse();
export const growthFor = (userId: string) => growthOf(figured(userId).map((f) => f.figures));

/** Sentences got wrong once, and the same point said right in the latest call where it came up. */
export function wonOver(userId: string): { key: PointKey; id: number; fix: Fix; now: string }[] {
  const reports = listTalks(userId).flatMap((t) => t.report ?? []);
  return listPoints(userId).flatMap(({ key, id, seen, state }) => {
    if (!seen || (state !== 'mastered' && state !== 'to_check')) return [];
    const quotes = reports.map((r) => r.used.find((u) => u.key === key)?.quotes ?? []);
    // The longest one: a sentence speaks better than two words.
    const [now] = (quotes.find((q) => q.length) ?? []).toSorted((a, b) => b.length - a.length);
    const fix = pointFixes(id).at(-1);
    return now && fix ? [{ key, id, fix, now }] : [];
  });
}

function figuresAt(t: Talk): TalkView['figures'] {
  const all = figured(t.userId);
  const now = all.find((f) => f.at === t.createdAt)?.figures;
  if (!now) return null;
  const before = all.filter((f) => f.at < t.createdAt).slice(-3);
  // The same list twice: the average of the calls just before.
  const mean = growthOf([...before, ...before].map((f) => f.figures))?.now ?? null;
  return { now, before: mean };
}

export function toView(t: Talk, words: Words): TalkView {
  const { topic: _, userId, pace: __, ...rest } = t;
  const messages = getMessages(t.id);
  const count = (role: Message['role']) =>
    messages.reduce((n, m) => n + (m.role === role ? countWords(m.text) : 0), 0);
  const [mine, others] = [count('user'), count('assistant')];
  const score = overallScore(t.report);
  const before =
    score === null
      ? undefined
      : listTalks(userId).find((o) => o.createdAt < t.createdAt && overallScore(o.report) !== null);
  const keys = t.report ? [...t.report.weakPoints, ...t.report.used].map((p) => p.key) : [];
  return {
    ...rest,
    messages,
    score,
    words: mine,
    title: titleOf(t, words),
    partner: partnerOf(t.situation),
    previousScore: before ? overallScore(before.report) : null,
    figures: figuresAt(t),
    share: mine + others ? mine / (mine + others) : 0,
    targets: toSay(t).map(({ text, heard }) => ({ text, heard: heard(messages) })),
    points: keys.length ? listPoints(userId).filter((p) => keys.includes(p.key)) : [],
  };
}
