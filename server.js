import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import os from 'os';
import { randomUUID } from 'crypto';
import { extract, parseQuestions } from './importer.js';
import {
  listQuizzes, getQuiz, createQuiz, updateQuiz,
  archiveQuiz, deleteQuiz, normalizeSettings
} from './db.js';

const app  = express();
const http = createServer(app);
const io   = new Server(http, { transports: ['websocket', 'polling'] });

const PORT        = process.env.PORT || 3000;
const ADMIN_KEY   = process.env.ADMIN_KEY || '';          // unset = cleanup disabled
const GRACE_MIN   = Number(process.env.EDIT_GRACE_MINUTES || 0); // 0 = frozen on publish

app.use(express.json({ limit: '14mb' }));
// Always revalidate: a redeployed page must never be served from a stale cache.
app.use(express.static('public', {
  etag: true,
  lastModified: true,
  setHeaders(res) { res.setHeader('Cache-Control', 'no-cache'); }
}));

function lanIp() {
  for (const iface of Object.values(os.networkInterfaces()))
    for (const a of iface || [])
      if (a.family === 'IPv4' && !a.internal) return a.address;
  return 'localhost';
}
const origin = () => process.env.PUBLIC_HOST
  ? `https://${process.env.PUBLIC_HOST}`
  : `http://${lanIp()}:${PORT}`;

/* ---------- helpers ---------- */
const isAdmin = req =>
  ADMIN_KEY !== '' && req.get('x-admin-key') === ADMIN_KEY;

function editableUntil(quiz) {
  if (GRACE_MIN <= 0) return null;
  return new Date(quiz.created_at.replace(' ', 'T') + 'Z').getTime() + GRACE_MIN * 60000;
}
function canEdit(quiz) {
  if (quiz.is_bank) return false;
  const until = editableUntil(quiz);
  return until !== null && Date.now() < until;
}

function validate(body) {
  if (!body || typeof body.title !== 'string' || !body.title.trim())
    return 'Give the quiz a title.';
  const mode = body.mode === 'quiz' ? 'quiz' : 'game';
  if (!Array.isArray(body.questions) || body.questions.length === 0)
    return 'Add at least one question.';
  if (body.questions.length > 50) return 'Fifty questions is the maximum.';
  for (const [i, q] of body.questions.entries()) {
    const n = i + 1;
    if (typeof q.text !== 'string' || !q.text.trim()) return `Question ${n} has no text.`;
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 4)
      return `Question ${n}: between 2 and 4 answers.`;
    if (q.options.some(o => typeof o !== 'string' || !o.trim()))
      return `Question ${n}: fill in every answer.`;
    const hasCorrect = Number.isInteger(q.correct);
    if (mode === 'game' && !hasCorrect)
      return `Question ${n}: mark which answer is correct.`;
    if (hasCorrect && (q.correct < 0 || q.correct >= q.options.length))
      return `Question ${n}: tick which answer is correct.`;
    const t = Number(q.time);
    if (!Number.isFinite(t) || t < 5 || t > 300)
      return `Question ${n}: time must be between 5 and 300 seconds.`;
  }
  return null;
}

/* ---------- REST ---------- */
app.get('/api/config', (req, res) => res.json({
  graceMinutes: GRACE_MIN,
  adminEnabled: ADMIN_KEY !== ''
}));

app.get('/api/quizzes', (req, res) =>
  res.json(listQuizzes({ includeArchived: isAdmin(req) })));

app.get('/api/quizzes/:id', (req, res) => {
  const quiz = getQuiz(Number(req.params.id));
  if (!quiz) return res.status(404).json({ error: 'Quiz not found.' });
  quiz.canEdit = canEdit(quiz);
  res.json(quiz);
});

app.post('/api/quizzes', (req, res) => {
  const err = validate(req.body);
  if (err) return res.status(400).json({ error: err });
  const id = Number(createQuiz(req.body));
  res.status(201).json({ id, graceMinutes: GRACE_MIN });
});

app.put('/api/quizzes/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = getQuiz(id);
  if (!existing) return res.status(404).json({ error: 'Quiz not found.' });
  if (!canEdit(existing) && !isAdmin(req))
    return res.status(403).json({
      error: existing.is_bank
        ? 'Ready-made quizzes cannot be edited. Make a copy to change it.'
        : 'This cannot be changed now. Make a copy to change it.'
    });
  const err = validate(req.body);
  if (err) return res.status(400).json({ error: err });
  updateQuiz(id, req.body);
  res.json({ ok: true });
});

app.post('/api/quizzes/:id/archive', (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ error: "You don't have permission to do that." });
  const id = Number(req.params.id);
  if (!getQuiz(id)) return res.status(404).json({ error: 'Quiz not found.' });
  archiveQuiz(id, req.body?.archived !== false);
  res.json({ ok: true });
});

app.delete('/api/quizzes/:id', (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({
    error: "Quizzes can't be deleted once they have been used."
  });
  const id = Number(req.params.id);
  if (!getQuiz(id)) return res.status(404).json({ error: 'Quiz not found.' });
  deleteQuiz(id);
  res.json({ ok: true });
});

app.post('/api/import', async (req, res) => {
  const { filename, data } = req.body || {};
  if (typeof filename !== 'string' || typeof data !== 'string' || !data)
    return res.status(400).json({ error: 'No file was received.' });

  let buf;
  try { buf = Buffer.from(data, 'base64'); }
  catch { return res.status(400).json({ error: 'That file could not be read.' }); }
  if (buf.length > 10 * 1024 * 1024)
    return res.status(413).json({ error: 'That file is larger than 10 MB.' });

  try {
    const { questions, notes } = parseQuestions(await extract(filename, buf));
    res.json({ questions, notes });
  } catch (e) {
    res.status(400).json({ error: e.message || 'That file could not be read.' });
  }
});

/* ---------- live game ---------- */
const games   = new Map();
const sockets = new Map();

/* Game codes are five characters, letters and digits mixed, e.g. AB5SA.
   I, L, O, 0 and 1 are left out: across a lecture hall on a projector,
   nobody should have to guess whether that is a one or an l. */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LEN = 5;

/* Typed on a phone, a code may arrive lowercase or with stray spaces. */
const tidyCode = v => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const newPin = () => {
  let p;
  do {
    p = Array.from({ length: CODE_LEN },
      () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  } while (games.has(p));
  return p;
};
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function prepareQuestions(quiz) {
  let qs = quiz.questions.map(q => ({ ...q, options: [...q.options] }));
  if (quiz.settings.shuffleQuestions) qs = shuffle(qs);
  if (quiz.settings.shuffleAnswers) {
    qs = qs.map(q => {
      const idx = shuffle(q.options.map((_, i) => i));
      return {
        ...q,
        options: idx.map(i => q.options[i]),
        correct: q.correct === null ? null : idx.indexOf(q.correct)
      };
    });
  }
  return qs;
}

const leaderboard = g => [...g.players.values()]
  .sort((a, b) => b.score - a.score)
  .map(p => ({ name: p.name, score: p.score, avatar: p.avatar }));

/* Someone whose phone dropped is still in the room; they just cannot hear us
   for the moment. Only the people we can actually reach count as present. */
const here = g => [...g.players.values()].filter(p => !p.gone);

/* A question is finished when everyone still in the room has answered.
   Answers from people who have since dropped must not stand in for the
   people who are still waiting, or the question closes out from under them. */
const answeredHere = g =>
  [...g.players.entries()].filter(([token, p]) => !p.gone && g.answers.has(token)).length;

function pushPlayers(g) {
  io.to(g.hostId).emit('host:players',
    here(g).map(p => ({ name: p.name, avatar: p.avatar })));
}

/* Bring one player up to date with whatever is happening right now. */
function catchUp(g, token, socket) {
  if (g.state === 'question') {
    const q = g.questions[g.qIndex];
    const left = g.settings.useTimer
      ? Math.max(1, Math.ceil(q.time - (Date.now() - g.questionStart) / 1000))
      : null;
    socket.emit('question:open', {
      index: g.qIndex, total: g.questions.length,
      text: q.text, options: q.options, time: left,
      answered: g.answers.has(token)
    });
  } else if (g.state === 'closed') {
    socket.emit('player:hold');
  } else if (g.state === 'over') {
    socket.emit('game:over', {
      leaderboard: g.settings.showLeaderboard ? leaderboard(g) : null,
      showPoints: g.settings.showPoints
    });
  }
}

function closeQuestion(pin) {
  const g = games.get(pin);
  if (!g || g.state !== 'question') return;
  clearTimeout(g.timer);
  g.state = 'closed';
  const q = g.questions[g.qIndex];
  const s = g.settings;
  const scored = s.showPoints && q.correct !== null;

  for (const [token, p] of g.players) {
    const a = g.answers.get(token);
    const answered = a !== undefined;
    const correct = q.correct === null ? null : (answered && a.choice === q.correct);
    let gained = 0;
    if (scored && correct) {
      const frac = s.useTimer ? Math.min(a.elapsed / (q.time * 1000), 1) : 0;
      gained = Math.round(1000 * (1 - frac / 2));
      p.score += gained; p.streak += 1;
    } else if (scored) {
      p.streak = 0;
    }
    if (p.gone) continue;
    io.to(p.sid).emit('player:result', {
      answered, correct, gained,
      score: p.score, streak: p.streak,
      showPoints: s.showPoints,
      revealAnswer: s.revealAnswer && q.correct !== null,
      studentResults: s.studentResults,
      counts: s.studentResults ? g.counts[g.qIndex] : null,
      options: s.studentResults ? q.options : null,
      correctIndex: s.revealAnswer ? q.correct : null
    });
  }

  io.to(g.hostId).emit('host:closed', {
    correct: s.revealAnswer ? q.correct : null,
    counts: g.counts[g.qIndex],
    options: q.options,
    answered: g.answers.size,
    total: Math.max(here(g).length, g.answers.size),
    leaderboard: s.showLeaderboard ? leaderboard(g) : null,
    last: g.qIndex === g.questions.length - 1
  });
}

function classReport(g) {
  const rows = g.questions.map((q, i) => {
    const counts = g.counts[i];
    const total = counts.reduce((a, b) => a + b, 0);
    const pct = (q.correct === null || total === 0)
      ? null : Math.round(counts[q.correct] / total * 100);
    return { text: q.text, options: q.options, counts, total, correct: q.correct, pct };
  });
  const graded = rows.filter(r => r.pct !== null);
  return {
    title: g.title, subject: g.subject, mode: g.mode,
    players: g.players.size,
    average: graded.length
      ? Math.round(graded.reduce((s, r) => s + r.pct, 0) / graded.length) : null,
    hardest: graded.length
      ? graded.indexOf(graded.reduce((m, r) => r.pct < m.pct ? r : m)) + 1 : null,
    rows
  };
}

io.on('connection', socket => {

  socket.on('host:create', (quizId, cb) => {
    const quiz = getQuiz(Number(quizId));
    if (!quiz) return cb({ error: 'Quiz not found.' });
    if (!quiz.questions.length) return cb({ error: 'That quiz has no questions.' });

    const pin = newPin();
    const hostToken = randomUUID();
    const questions = prepareQuestions(quiz);
    games.set(pin, {
      pin, hostId: socket.id, hostToken, hostGone: null,
      title: quiz.title, subject: quiz.subject,
      mode: quiz.mode, settings: quiz.settings,
      questions, counts: questions.map(q => q.options.map(() => 0)),
      players: new Map(), answers: new Map(),
      qIndex: -1, state: 'lobby', timer: null, questionStart: 0
    });
    sockets.set(socket.id, { pin, role: 'host' });
    socket.join(pin);
    cb({ pin, hostToken, title: quiz.title, subject: quiz.subject, mode: quiz.mode,
         settings: quiz.settings, count: questions.length, origin: origin() });
  });

  /* The projector laptop lost Wi-Fi for a moment. Put it back in charge. */
  socket.on('host:resume', ({ pin, token }, cb) => {
    const g = games.get(tidyCode(pin));
    if (!g || !token || g.hostToken !== token)
      return cb({ error: 'That game is no longer running.' });

    clearTimeout(g.hostGone); g.hostGone = null;
    g.hostId = socket.id;
    sockets.set(socket.id, { pin: g.pin, role: 'host' });
    socket.join(g.pin);

    const q = g.state === 'question' ? g.questions[g.qIndex] : null;
    cb({
      ok: true, pin: g.pin, title: g.title, subject: g.subject,
      mode: g.mode, settings: g.settings, count: g.questions.length,
      origin: origin(), state: g.state,
      players: here(g).map(p => ({ name: p.name, avatar: p.avatar })),
      question: q ? {
        index: g.qIndex, total: g.questions.length,
        text: q.text, options: q.options,
        time: g.settings.useTimer
          ? Math.max(1, Math.ceil(q.time - (Date.now() - g.questionStart) / 1000))
          : null
      } : null,
      answered: answeredHere(g),
      last: g.qIndex === g.questions.length - 1,
      report: g.state === 'over' ? classReport(g) : null
    });
  });

  socket.on('player:join', ({ pin, name, avatar }, cb) => {
    const g = games.get(tidyCode(pin));
    if (!g) return cb({ error: 'Game not found — check the code.' });
    if (g.state === 'over') return cb({ error: 'That game has finished.' });
    if (g.players.size >= 500) return cb({ error: 'This game is full.' });

    name = String(name || '').trim().slice(0, 20);
    if (!name) return cb({ error: 'Enter a name.' });

    /* Someone who closed the tab has lost their token, so the only thing
       they can prove is their name. If that name belongs to a player who
       has dropped, this is them coming back — hand them their score. */
    const existing = [...g.players.entries()]
      .find(([, p]) => p.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      const [oldToken, p] = existing;
      if (!p.gone) return cb({ error: 'That name is taken.' });
      clearTimeout(p.goneTimer);
      p.goneTimer = null; p.gone = false; p.sid = socket.id;
      sockets.set(socket.id, { pin: g.pin, role: 'player', token: oldToken });
      socket.join(g.pin);
      pushPlayers(g);
      cb({ ok: true, token: oldToken, name: p.name, avatar: p.avatar, score: p.score,
           title: g.title, mode: g.mode, settings: g.settings });
      return catchUp(g, oldToken, socket);
    }

    const av = Number.isInteger(avatar) && avatar >= 0 && avatar < 12 ? avatar : 0;
    const token = randomUUID();
    g.players.set(token, {
      name, avatar: av, score: 0, streak: 0,
      sid: socket.id, gone: false, goneTimer: null
    });
    sockets.set(socket.id, { pin: g.pin, role: 'player', token });
    socket.join(g.pin);
    pushPlayers(g);
    cb({ ok: true, token, name, avatar: av,
         title: g.title, mode: g.mode, settings: g.settings, score: 0 });
    // Arriving late is fine — drop them straight into the question in progress.
    catchUp(g, token, socket);
  });

  /* Same person, new connection. Their score and streak come back with them. */
  socket.on('player:rejoin', ({ pin, token }, cb) => {
    const g = games.get(tidyCode(pin));
    if (!g) return cb({ error: 'gone' });
    const p = token && g.players.get(token);
    if (!p) return cb({ error: 'gone' });

    clearTimeout(p.goneTimer);
    p.goneTimer = null; p.gone = false; p.sid = socket.id;
    sockets.set(socket.id, { pin: g.pin, role: 'player', token });
    socket.join(g.pin);
    pushPlayers(g);
    cb({ ok: true, token, name: p.name, avatar: p.avatar, score: p.score,
         title: g.title, mode: g.mode, settings: g.settings });
    catchUp(g, token, socket);
  });

  socket.on('host:next', () => {
    const s = sockets.get(socket.id);
    const g = s && games.get(s.pin);
    if (!g || g.hostId !== socket.id || g.state === 'question') return;

    g.qIndex++;
    if (g.qIndex >= g.questions.length) {
      g.state = 'over';
      const report = classReport(g);
      io.to(g.hostId).emit('game:report', report);
      for (const p of g.players.values()) {
        if (p.gone) continue;
        io.to(p.sid).emit('game:over', {
          leaderboard: g.settings.showLeaderboard ? leaderboard(g) : null,
          showPoints: g.settings.showPoints
        });
      }
      return;
    }
    const q = g.questions[g.qIndex];
    g.answers.clear();
    g.state = 'question';
    g.questionStart = Date.now();
    io.to(g.pin).emit('question:open', {
      index: g.qIndex, total: g.questions.length,
      text: q.text, options: q.options,
      time: g.settings.useTimer ? q.time : null
    });
    if (g.settings.useTimer)
      g.timer = setTimeout(() => closeQuestion(g.pin), q.time * 1000);
  });

  socket.on('host:skip', () => {
    const s = sockets.get(socket.id);
    const g = s && games.get(s.pin);
    if (g && g.hostId === socket.id) closeQuestion(g.pin);
  });

  socket.on('player:answer', choice => {
    const s = sockets.get(socket.id);
    const g = s && games.get(s.pin);
    if (!g || g.state !== 'question') return;
    if (!s.token || !g.players.has(s.token) || g.answers.has(s.token)) return;
    const q = g.questions[g.qIndex];
    if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return;

    g.answers.set(s.token, { choice, elapsed: Date.now() - g.questionStart });
    g.counts[g.qIndex][choice]++;
    io.to(g.hostId).emit('host:answered', { n: answeredHere(g), of: here(g).length });
    if (answeredHere(g) >= here(g).length) closeQuestion(g.pin);
  });

  socket.on('disconnect', () => {
    const s = sockets.get(socket.id);
    sockets.delete(socket.id);
    if (!s) return;
    const g = games.get(s.pin);
    if (!g) return;

    if (s.role === 'host') {
      if (g.hostId !== socket.id) return;      // a resume already took over
      g.hostGone = setTimeout(() => {
        clearTimeout(g.timer);
        io.to(g.pin).emit('game:ended');
        games.delete(g.pin);
      }, 5 * 60 * 1000);
      return;
    }

    const p = g.players.get(s.token);
    if (!p || p.sid !== socket.id) return;     // they already reconnected
    p.gone = true;
    pushPlayers(g);

    // Hold their place for a few minutes in case the signal comes back.
    p.goneTimer = setTimeout(() => {
      g.players.delete(s.token);
      g.answers.delete(s.token);
      pushPlayers(g);
    }, 3 * 60 * 1000);

    // Everyone still in the room may already have answered.
    if (g.state === 'question' && here(g).length > 0 && answeredHere(g) >= here(g).length)
      closeQuestion(g.pin);
    else
      io.to(g.hostId).emit('host:answered', { n: answeredHere(g), of: here(g).length });
  });
});

http.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('   BruinBrain');
  console.log('   ----------------------------------------');
  console.log(`   This computer : http://localhost:${PORT}`);
  console.log(`   Same Wi-Fi    : http://${lanIp()}:${PORT}`);
  if (ADMIN_KEY) console.log('   Admin cleanup : enabled');
  if (GRACE_MIN > 0) console.log(`   Edit window   : ${GRACE_MIN} min after publishing`);
  else console.log('   Published quizzes are frozen');
  console.log('');
});
