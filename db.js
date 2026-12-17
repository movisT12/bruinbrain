/* BruinBrain data layer — Node's built-in SQLite, no native modules. */
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync('bruinbrain.db');

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS quizzes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL,
  subject     TEXT    NOT NULL DEFAULT 'General',
  author      TEXT    NOT NULL DEFAULT 'Anonymous',
  role        TEXT    NOT NULL DEFAULT 'student',
  mode        TEXT    NOT NULL DEFAULT 'game',
  settings    TEXT    NOT NULL DEFAULT '{}',
  is_bank     INTEGER NOT NULL DEFAULT 0,
  archived    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS questions (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_id   INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  position  INTEGER NOT NULL,
  text      TEXT    NOT NULL,
  options   TEXT    NOT NULL,
  correct   INTEGER,
  time      INTEGER NOT NULL DEFAULT 20
);

CREATE INDEX IF NOT EXISTS idx_questions_quiz ON questions(quiz_id, position);
`);

/* ---------- settings ---------- */
export const DEFAULTS = {
  game: { showLeaderboard: true,  showPoints: true,  useTimer: true,
          revealAnswer: true,  studentResults: true,
          shuffleQuestions: false, shuffleAnswers: false },
  quiz: { showLeaderboard: false, showPoints: false, useTimer: false,
          revealAnswer: false, studentResults: true,
          shuffleQuestions: false, shuffleAnswers: false }
};
export const SETTING_KEYS = Object.keys(DEFAULTS.game);

export function normalizeSettings(mode, raw) {
  const base = { ...DEFAULTS[mode === 'quiz' ? 'quiz' : 'game'] };
  if (raw && typeof raw === 'object')
    for (const k of SETTING_KEYS)
      if (typeof raw[k] === 'boolean') base[k] = raw[k];
  return base;
}

function hydrate(row) {
  row.is_bank  = !!row.is_bank;
  row.archived = !!row.archived;
  let parsed = {};
  try { parsed = JSON.parse(row.settings || '{}'); } catch (e) {}
  row.settings = normalizeSettings(row.mode, parsed);
  return row;
}

/* ---------- transactions ---------- */
function tx(fn) {
  return (...args) => {
    db.exec('BEGIN');
    try { const out = fn(...args); db.exec('COMMIT'); return out; }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  };
}

/* ---------- reads ---------- */
export function listQuizzes({ includeArchived = false } = {}) {
  const rows = db.prepare(`
    SELECT q.id, q.title, q.subject, q.author, q.role, q.mode, q.settings,
           q.is_bank, q.archived, q.created_at,
           COUNT(n.id) AS question_count
    FROM quizzes q LEFT JOIN questions n ON n.quiz_id = q.id
    ${includeArchived ? '' : 'WHERE q.archived = 0'}
    GROUP BY q.id ORDER BY q.is_bank DESC, q.created_at DESC
  `).all();
  return rows.map(hydrate);
}

export function getQuiz(id) {
  const quiz = db.prepare('SELECT * FROM quizzes WHERE id = ?').get(id);
  if (!quiz) return null;
  hydrate(quiz);
  quiz.questions = db.prepare(
    'SELECT text, options, correct, time FROM questions WHERE quiz_id = ? ORDER BY position'
  ).all(id).map(r => ({
    text: r.text,
    options: JSON.parse(r.options),
    correct: r.correct === null || r.correct === undefined ? null : Number(r.correct),
    time: r.time
  }));
  return quiz;
}

/* ---------- writes ---------- */
const insertQuiz = db.prepare(
  'INSERT INTO quizzes (title, subject, author, role, mode, settings, is_bank) VALUES (?, ?, ?, ?, ?, ?, ?)'
);
const insertQuestion = db.prepare(
  'INSERT INTO questions (quiz_id, position, text, options, correct, time) VALUES (?, ?, ?, ?, ?, ?)'
);

export const createQuiz = tx((data, isBank = false) => {
  const mode = data.mode === 'quiz' ? 'quiz' : 'game';
  const info = insertQuiz.run(
    data.title.trim(),
    (data.subject || 'General').trim(),
    (data.author || 'Anonymous').trim(),
    data.role || 'student',
    mode,
    JSON.stringify(normalizeSettings(mode, data.settings)),
    isBank ? 1 : 0
  );
  const id = Number(info.lastInsertRowid);
  data.questions.forEach((q, i) =>
    insertQuestion.run(id, i, q.text.trim(), JSON.stringify(q.options),
      q.correct === null || q.correct === undefined ? null : Number(q.correct),
      Number(q.time) || 20)
  );
  return id;
});

export const updateQuiz = tx((id, data) => {
  const mode = data.mode === 'quiz' ? 'quiz' : 'game';
  db.prepare('UPDATE quizzes SET title=?, subject=?, author=?, mode=?, settings=? WHERE id=?')
    .run(data.title.trim(), (data.subject || 'General').trim(),
         (data.author || 'Anonymous').trim(), mode,
         JSON.stringify(normalizeSettings(mode, data.settings)), id);
  db.prepare('DELETE FROM questions WHERE quiz_id = ?').run(id);
  data.questions.forEach((q, i) =>
    insertQuestion.run(id, i, q.text.trim(), JSON.stringify(q.options),
      q.correct === null || q.correct === undefined ? null : Number(q.correct),
      Number(q.time) || 20)
  );
});

export const archiveQuiz = (id, on = true) =>
  db.prepare('UPDATE quizzes SET archived = ? WHERE id = ?').run(on ? 1 : 0, id);
export const deleteQuiz  = id => db.prepare('DELETE FROM quizzes WHERE id = ?').run(id);
export const bankCount   = () => db.prepare('SELECT COUNT(*) c FROM quizzes WHERE is_bank = 1').get().c;

export default db;
