import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dataDir } from './config.ts';
import { byPriority, type Event, pointState } from './points.ts';
import { normalize } from './report.ts';
import { countWords, overallScore, partnerLevel } from './score.ts';
import { CUSTOM, INTRO, PRACTICE, partnerOf, type SituationId } from './situations.ts';
import { mergeTurns } from './turns.ts';
import type {
  Category,
  Lesson,
  LessonView,
  Level,
  Message,
  Point,
  Report,
  Talk,
  TalkView,
} from './types.ts';
import type { Words } from './words/en.ts';

function open() {
  const db = new DatabaseSync(join(dataDir(), 'dring.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS points (
      id INTEGER PRIMARY KEY, userId TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL, createdAt INTEGER NOT NULL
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
      ok INTEGER NOT NULL, note TEXT NOT NULL, PRIMARY KEY (talkId, pointId)
    );
    CREATE TABLE IF NOT EXISTS lessons (
      id TEXT PRIMARY KEY, pointId INTEGER NOT NULL REFERENCES points(id) ON DELETE CASCADE,
      createdAt INTEGER NOT NULL, status TEXT NOT NULL, error TEXT, content TEXT
    );
    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY, lessonId TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      at INTEGER NOT NULL, good INTEGER NOT NULL, total INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (userId TEXT PRIMARY KEY, level TEXT);
    CREATE INDEX IF NOT EXISTS talks_user ON talks(userId);
    CREATE INDEX IF NOT EXISTS points_user ON points(userId);
  `);
  return db;
}

// Kept on globalThis to survive hot reloading.
const store = globalThis as unknown as { dringDb?: DatabaseSync };
export const db = () => (store.dringDb ??= open());

/** Gives this person what was done before accounts existed. */
export function adoptLocalData(userId: string) {
  for (const table of ['talks', 'points'])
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

const parseTalk = (row: Record<string, unknown>) =>
  ({ ...row, report: row.report ? JSON.parse(row.report as string) : null }) as Talk;

export function createTalk(
  t: Pick<Talk, 'userId' | 'situation' | 'topic' | 'level' | 'minutes' | 'correction' | 'pointId'>,
) {
  const id = crypto.randomUUID();
  db()
    .prepare(
      "INSERT INTO talks (id, userId, createdAt, situation, topic, level, minutes, correction, pointId, status) VALUES (?,?,?,?,?,?,?,?,?,'ready')",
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

/** Saves the report and what it says about each weak point, all at once. */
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
    const known = d.prepare('SELECT id, name FROM points WHERE userId=?').all(userId) as {
      id: number;
      name: string;
    }[];
    const find = (name: string) => known.find((p) => normalize(p.name) === normalize(name))?.id;
    const observe = d.prepare(
      'INSERT OR REPLACE INTO observations (talkId, pointId, ok, note) VALUES (?,?,?,?)',
    );
    for (const p of report.weakPoints) {
      const pointId =
        find(p.name) ??
        Number(
          d
            .prepare('INSERT INTO points (userId, name, category, createdAt) VALUES (?,?,?,?)')
            .run(userId, p.name, p.category, Date.now()).lastInsertRowid,
        );
      observe.run(id, pointId, 0, p.detail);
    }
    for (const name of report.mastered) {
      const pointId = find(name);
      if (pointId) observe.run(id, pointId, 1, '');
    }
    d.exec('COMMIT');
  } catch (e) {
    d.exec('ROLLBACK');
    throw e;
  }
}

/* Weak points */

type Seen = { ok: number; note: string; at: number };
const observationsOf = (pointId: number) =>
  db()
    .prepare(
      'SELECT o.ok, o.note, t.createdAt AS at FROM observations o JOIN talks t ON t.id = o.talkId WHERE o.pointId=? ORDER BY t.createdAt DESC',
    )
    .all(pointId) as Seen[];

export function listPoints(userId: string): Point[] {
  const rows = db()
    .prepare('SELECT id, name, category, createdAt FROM points WHERE userId=?')
    .all(userId) as { id: number; name: string; category: Category; createdAt: number }[];
  return rows
    .map((p) => {
      const seen = observationsOf(p.id);
      const attempts = db()
        .prepare(
          'SELECT a.at, a.good, a.total FROM attempts a JOIN lessons l ON l.id = a.lessonId WHERE l.pointId=?',
        )
        .all(p.id) as { at: number; good: number; total: number }[];
      const events: Event[] = [
        ...seen.map((o) => ({ kind: 'talk' as const, at: o.at, ok: !!o.ok })),
        ...attempts.map((a) => ({ kind: 'lesson' as const, at: a.at, score: a.good / a.total })),
      ];
      const lesson = db()
        .prepare(
          'SELECT id, status, (SELECT MAX(1.0 * good / total) FROM attempts WHERE lessonId = lessons.id) AS best FROM lessons WHERE pointId=? ORDER BY createdAt DESC LIMIT 1',
        )
        .get(p.id);
      const wrong = seen.filter((o) => !o.ok);
      return {
        id: p.id,
        name: p.name,
        category: p.category,
        state: pointState(events),
        latest: wrong[0]?.note ?? '',
        seen: wrong.length,
        lastSeen: wrong[0]?.at ?? p.createdAt,
        // A plain copy: React refuses SQLite rows, which have no prototype.
        lesson: lesson ? ({ ...lesson } as unknown as Point['lesson']) : null,
      };
    })
    .sort(byPriority);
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
    .filter((o) => !o.ok)
    .slice(0, 5)
    .map((o) => o.note);

/** The corrections from the calls in which this point was a problem. */
export function pointFixes(id: number) {
  const talks = db()
    .prepare(
      'SELECT t.report FROM talks t JOIN observations o ON o.talkId = t.id WHERE o.pointId=? AND o.ok=0 AND t.report IS NOT NULL ORDER BY t.createdAt DESC LIMIT 3',
    )
    .all(id);
  return talks.flatMap((t) =>
    (JSON.parse(t.report as string) as Report).corrections.map(({ said, better }) => ({
      said,
      better,
    })),
  );
}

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

export function addAttempt(lessonId: string, good: number, total: number) {
  db()
    .prepare('INSERT INTO attempts (lessonId, at, good, total) VALUES (?,?,?,?)')
    .run(lessonId, Date.now(), good, total);
}

export function toLessonView(lesson: Lesson): LessonView {
  const point = db().prepare('SELECT name FROM points WHERE id=?').get(lesson.pointId) as {
    name: string;
  };
  const attempts = db()
    .prepare('SELECT good, total, at FROM attempts WHERE lessonId=? ORDER BY at')
    .all(lesson.id) as LessonView['attempts'];
  return { ...lesson, point: point.name, attempts: attempts.map((a) => ({ ...a })) };
}

/* What the browser sees */

export function titleOf(t: Talk, words: Words) {
  if (t.situation === PRACTICE) {
    const point = t.pointId && db().prepare('SELECT name FROM points WHERE id=?').get(t.pointId);
    return point ? (point.name as string) : words.situations.practice.title;
  }
  if (t.situation === INTRO) return words.situations.intro.title;
  if (t.situation === CUSTOM) return t.topic.split('\n')[0].slice(0, 90);
  return words.situations[t.situation as SituationId]?.title ?? words.call.title;
}

export function toView(t: Talk, words: Words): TalkView {
  const { topic: _, userId, ...rest } = t;
  const messages = getMessages(t.id);
  const count = (role: Message['role']) =>
    messages.reduce((n, m) => n + (m.role === role ? countWords(m.text) : 0), 0);
  const [mine, others] = [count('user'), count('assistant')];
  const score = overallScore(t.report);
  const before =
    score === null
      ? undefined
      : listTalks(userId).find((o) => o.createdAt < t.createdAt && overallScore(o.report) !== null);
  const names = t.report
    ? [...t.report.weakPoints.map((p) => p.name), ...t.report.mastered].map(normalize)
    : [];
  return {
    ...rest,
    messages,
    score,
    words: mine,
    title: titleOf(t, words),
    partner: partnerOf(t.situation),
    previousScore: before ? overallScore(before.report) : null,
    share: mine + others ? mine / (mine + others) : 0,
    points: names.length ? listPoints(userId).filter((p) => names.includes(normalize(p.name))) : [],
  };
}
