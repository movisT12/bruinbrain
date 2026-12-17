/* Turns a Word, PowerPoint, text or Markdown file into draft questions.
   Nothing is saved here — whatever comes out lands in the builder for the
   person to read, fix and approve before it ever becomes a quiz. */

import JSZip from 'jszip';

const unent = s => String(s)
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/&amp;/g, '&');

/* In both formats the readable words live in text elements and every other
   element holds only formatting, so dropping the tags leaves the prose. */
const flatten = (xml, breakTags, paraTag) => unent(
  xml
    .replace(new RegExp(`<(?:${breakTags})[^>]*>`, 'g'), '\n')
    .replace(new RegExp(`</${paraTag}>`, 'g'), '\n')
    // An empty paragraph is written self-closing, and it is a blank line.
    .replace(new RegExp(`<${paraTag}(?:\\s[^>]*)?/>`, 'g'), '\n\n')
    .replace(/<[^>]+>/g, '')
);

/* Word and PowerPoint files are zip archives. Anything else that lands here
   is either corrupted or not what the person thought it was. */
async function open(buf, kind) {
  try { return await JSZip.loadAsync(buf); }
  catch { throw new Error(`That file could not be opened. Make sure it is a ${kind} file and not damaged.`); }
}

async function fromDocx(buf) {
  const zip = await open(buf, 'Word (.docx)');
  const file = zip.file('word/document.xml');
  if (!file) throw new Error('That file is not a Word document.');
  return flatten(await file.async('string'), 'w:br|w:cr', 'w:p');
}

async function fromPptx(buf) {
  const zip = await open(buf, 'PowerPoint (.pptx)');
  const slides = Object.keys(zip.files)
    .filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  if (!slides.length) throw new Error('That file is not a PowerPoint presentation.');

  const out = [];
  for (const name of slides) {
    const lines = flatten(await zip.file(name).async('string'), 'a:br', 'a:p')
      .split('\n')
      // Right-trim only: a leading indent is part of the code.
      .map(l => l.replace(/\s+$/, ''))
      .filter(l => l.trim());
    if (lines.length) out.push(lines.join('\n'));
  }
  return out.join('\n\n@@SLIDE@@\n\n');
}

/* ---------- turning text into questions ---------- */

const RE = {
  slide:    /^@@SLIDE@@$/,
  // The space after "1." is optional: people type "1.Which" all the time.
  // Without a space the next character must not be a digit, so that a
  // decimal like "3.14 is pi" is not read as question 3.
  question: /^(?:Q(?:uestion)?\s*\d*\s*[.):\-]|\d+\s*[.)])(?:\s+|(?![0-9]))\s*(.*)$/i,
  lettered: /^\(?([A-Ha-h])[.)\]]\s+(.+)$/,
  bullet:   /^[-*•▪]\s+(.+)$/,
  answer:   /^(?:Answer|Correct(?:\s*answer)?|Ans|Key)\s*[:=\-]\s*([A-Ha-h]|\d)\b/i,
  keyHead:  /^answer\s*key\b/i,
  // A key line: "3. C — because…", "C — because…", "C) because…"
  keyLine:  /^(?:\d+\s*[.)]\s*)?([A-Ha-h])\s*(?:[—–:.)-]|\s)\s*\S/,
  // However a person happens to mark the right one.
  marked:   /\s*(?:\(\s*correct\s*\)|\[\s*x\s*\]|✓|✔)\s*$/i
};

const trim = s => s.replace(/^\s+|\s+$/g, '');

/* Code inside a question must never be mistaken for an answer. These are the
   shapes that only code takes: an indent, a keyword opening a line, an
   assignment, a line closing on a brace or semicolon, a bare call. Anything
   ending in a question mark is a question, whatever else it looks like. */
function looksLikeCode(raw) {
  const t = trim(raw);
  if (!t) return false;
  if (/^[ \t]{2,}/.test(raw)) return true;
  if (/\?\s*$/.test(t)) return false;
  if (/^(?:def|class|import|from|return|for|while|if|elif|else|try|except|finally|with|print|console|function|var|let|const|public|private|static|void|echo|SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\b/i.test(t)) return true;
  if (/^[A-Za-z_$][\w$.\[\]]*\s*(?:\*\*|\/\/|[+\-*\/%|&^])?=[^=]/.test(t)) return true;
  if (/[;{}]\s*$/.test(t)) return true;
  if (/(?:->|=>|::)/.test(t)) return true;
  if (/^[\w$.]+\([^)]*\)\s*[:;]?\s*$/.test(t)) return true;
  return false;
}

/* Put a run of code in a fenced box so it keeps its line breaks and indents
   when the class sees it. A single unindented line is left as prose: one
   stray equals sign in a sentence should not turn it into a code box. */
function fenceCode(lines) {
  /* The author fenced it themselves — in Word, in Markdown, or by following
     a guide. Leave their boxes exactly as written instead of adding more. */
  if (lines.some(l => /^\s*```/.test(l))) {
    const text = lines.map(l => l.replace(/\s+$/, '')).join('\n')
      .replace(/^\s*\n+|\n+\s*$/g, '');
    const fences = (text.match(/^\s*```/gm) || []).length;
    return fences % 2 ? text + '\n```' : text;   // close a box left open
  }

  const out = [];
  let run = [];

  const closeRun = () => {
    while (run.length && !trim(run[run.length - 1])) run.pop();
    if (!run.length) return;
    if (run.length >= 2 || /^[ \t]{2,}/.test(run[0])) out.push('```', ...run, '```');
    else out.push(trim(run[0]));
    run = [];
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    if (!trim(line)) { if (run.length) run.push(''); continue; }
    if (looksLikeCode(line)) { run.push(line); continue; }
    closeRun();
    out.push(trim(line));
  }
  closeRun();
  return out.join('\n').replace(/^\s*\n+|\n+\s*$/g, '');
}

/* Read the whole document in one pass.

   Blank lines deliberately do NOT end a question. In a Word file a question,
   the code under it and its answers are usually separated by blank lines, and
   treating those as boundaries tears the three apart. The real boundaries are
   the answers themselves: lettering that starts over, or an unmarked line
   turning up once answers have begun. */
function readDocument(all) {
  const markerMode = all.some(l => RE.lettered.test(trim(l)) || RE.bullet.test(trim(l)));
  const out = [];
  let cur = null, lastLetter = -1;

  const start = () => { cur = { qLines: [], options: [], correct: null, marked: -1 }; lastLetter = -1; };
  const flush = () => {
    if (!cur) return;
    const text = fenceCode(cur.qLines);
    if (text || cur.options.length) {
      out.push({
        text,
        options: cur.options.filter(Boolean),
        correct: cur.correct !== null ? cur.correct : (cur.marked >= 0 ? cur.marked : null)
      });
    }
    cur = null;
  };

  for (const raw of all) {
    const line = trim(raw);

    if (RE.slide.test(line)) { flush(); continue; }

    if (!line) {
      // Keep a blank inside code; never let it end a question.
      if (cur && cur.qLines.length && !cur.options.length) cur.qLines.push('');
      continue;
    }

    if (!cur) start();

    const ans = line.match(RE.answer);
    if (ans) {
      const v = ans[1];
      cur.correct = /\d/.test(v) ? Number(v) - 1 : v.toUpperCase().charCodeAt(0) - 65;
      continue;
    }

    const lm = line.match(RE.lettered);
    const bm = line.match(RE.bullet);

    if (markerMode && (lm || bm)) {
      if (lm) {
        const letter = lm[1].toUpperCase().charCodeAt(0) - 65;
        // Lettering back at or before where it was means a new question.
        if (cur.options.length && letter <= lastLetter) { flush(); start(); }
        lastLetter = letter;
      }
      const body = lm ? lm[2] : bm[1];
      if (RE.marked.test(body)) cur.marked = cur.options.length;
      cur.options.push(trim(body.replace(RE.marked, '')));
      continue;
    }

    if (!markerMode) {
      // PowerPoint style: the first line of a slide asks and the rest answer,
      // but code belongs to the question however many lines it runs to.
      if (cur.qLines.length && !looksLikeCode(raw)) { cur.options.push(line); continue; }
      cur.qLines.push(raw);
      continue;
    }

    const qm = line.match(RE.question);

    // An unmarked line once answers have begun, or a freshly numbered
    // question, starts the next one.
    if (cur.options.length || (qm && cur.qLines.length)) { flush(); start(); }
    cur.qLines.push(qm ? (qm[1] || '') : raw);
  }

  flush();
  return out;
}

/* Many question sheets keep the answers in a key at the bottom rather than
   beside each question. Split that off so it is not read as more questions,
   and hand back the letters it lists, in order. */
function splitKey(raw) {
  const lines = String(raw).split(/\r?\n/);
  const at = lines.findIndex(l => RE.keyHead.test(trim(l)));
  if (at === -1) return { body: raw, key: [] };

  const key = [];
  for (const line of lines.slice(at + 1)) {
    const m = trim(line).match(RE.keyLine);
    if (m) key.push(m[1].toUpperCase().charCodeAt(0) - 65);
  }
  return { body: lines.slice(0, at).join('\n'), key };
}

/* A document's title and instructions sit above the very first question and
   get swept up with it. Strip those — but never a scenario line belonging to
   the question itself, which is why this only looks at the opening block and
   only when there is more above the question than a single line of setup. */
const HEADING = /^(?:instructions?|directions?|name\s*:|course\s*:|section\s*:|quiz\b|test\b|exam\b|practice\b|worksheet\b|chapter\b|unit\b|module\b|week\b)/i;

function dropPreamble(text, isFirst) {
  if (!isFirst || text.includes('```')) return text;
  const parts = text.split('\n').filter(l => trim(l));
  if (parts.length < 2) return text;

  const last = trim(parts[parts.length - 1]);
  if (!/[?:]$/.test(last)) return text;

  const lead = parts.slice(0, -1).map(trim);
  if (/[?:]$/.test(lead[0])) return text;
  // Two or more lines above it is a heading; one line is a scenario.
  if (lead.length < 2 && !HEADING.test(lead[0])) return text;
  return last;
}

export function parseQuestions(raw) {
  const questions = [], notes = [];
  const { body, key } = splitKey(raw);
  let skipped = 0, trimmed = 0;

  for (const b of readDocument(String(body).split(/\r?\n/))) {
    const text = dropPreamble(b.text, questions.length === 0);
    if (!text) continue;
    // A title or instructions above the first question is not a loss worth
    // reporting; something dropped mid-document is.
    if (b.options.length < 2) { if (questions.length) skipped++; continue; }
    if (b.options.length > 4) trimmed++;

    let correct = b.correct;
    if (correct === null || correct < 0 || correct > 3 || correct >= b.options.length) correct = null;

    questions.push({ text, options: b.options.slice(0, 4), correct, time: 20 });
  }

  /* Apply the answer key only when it lines up exactly. A key that is one
     short would shift every answer after it, which is worse than no key. */
  if (key.length) {
    if (key.length === questions.length) {
      questions.forEach((q, i) => {
        if (q.correct === null && key[i] >= 0 && key[i] < q.options.length) q.correct = key[i];
      });
    } else {
      notes.push('The answer key did not line up, so tick the right answers yourself.');
    }
  }

  /* Only say what the person has to do something about. */
  if (skipped) notes.push(`${skipped} ${skipped === 1 ? 'part was' : 'parts were'} left out for having no answers underneath.`);
  if (trimmed) notes.push(`${trimmed} ${trimmed === 1 ? 'question had' : 'questions had'} more than four answers, so the first four were kept.`);

  return { questions, notes };
}

/* ---------- entry point ---------- */

export async function extract(filename, buf) {
  const ext = String(filename).toLowerCase().split('.').pop();
  if (ext === 'docx') return fromDocx(buf);
  if (ext === 'pptx') return fromPptx(buf);
  if (ext === 'txt' || ext === 'md' || ext === 'csv') return buf.toString('utf8');
  if (ext === 'doc' || ext === 'ppt')
    throw new Error('That is the old Office format. Open it and use Save As to make a .docx or .pptx, then try again.');
  if (ext === 'pdf')
    throw new Error('PDF is not supported yet. Copy the text into Word, or paste it straight into a question.');
  throw new Error('Use a Word (.docx), PowerPoint (.pptx) or plain text file.');
}
