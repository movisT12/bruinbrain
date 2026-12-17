/* BruinBrain mark — simplified so it reads down to ~16px. */
export const MARK = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M60 4 L106 26 V68 C106 93 84 110 60 116 C36 110 14 93 14 68 V26 Z" fill="#003767"/>
  <circle cx="36" cy="44" r="13" fill="#C7DA30"/>
  <circle cx="84" cy="44" r="13" fill="#C7DA30"/>
  <circle cx="60" cy="66" r="30" fill="#C7DA30"/>
  <path d="M60 52 V66 M60 66 L48 78 M60 66 L72 78" stroke="#003767" stroke-width="8"
        stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <circle cx="60" cy="50" r="7" fill="#003767"/>
</svg>`;

export function header(active, role) {
  const link = (href, label, key) =>
    `<a href="${href}"${active === key ? ' class="on"' : ''}>${label}</a>`;
  // role: 'host' shows the hosting links, 'join' shows only Join, null shows everything
  const nav =
    role === 'join'
      ? `<a class="btn btn-sm" href="/play.html">Join a game</a>`
      : `${link('/', 'Home', 'home')}
         ${link('/library.html', 'Quizzes', 'library')}
         ${link('/create.html', 'Create', 'create')}
         ${role === 'host' ? '' : `<a class="btn btn-sm" href="/play.html" style="margin-left:6px">Join</a>`}`;
  return `
<span class="gbar"></span>
<header class="topbar"><div class="in">
  <a class="brand" href="/">${MARK}<span class="brandname">BruinBrain</span></a>
  <nav>${nav}</nav>
</div></header>`;
}

export function slimHeader(right = '') {
  return `
<span class="gbar"></span>
<header class="topbar"><div class="in">
  <a class="brand" href="/">${MARK}<span class="brandname">BruinBrain</span></a>
  <span class="spacer" style="color:var(--mut);font-size:14px;font-weight:600">${right}</span>
</div></header>`;
}

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

export function toast(msg, isErr) {
  const t = document.createElement('div');
  t.className = 'toast' + (isErr ? ' err' : '');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2800);
}

export const LETTERS = ['A', 'B', 'C', 'D'];

/* Question and answer text may contain code. Three backticks fence a block;
   single backticks mark something short inside a sentence. Everything else
   keeps the line breaks the author typed. */
export function rich(text) {
  const parts = String(text ?? '').split('```');
  return parts.map((part, i) => {
    if (i % 2) {
      return `<pre class="code">${esc(part.replace(/^\n/, '').replace(/\s+$/, ''))}</pre>`;
    }
    const body = part
      .replace(/\n+$/, m => (i < parts.length - 1 ? '' : m))
      .replace(/^\n+/, m => (i > 0 ? '' : m));
    return esc(body).replace(/`([^`\n]+)`/g, '<code class="ic">$1</code>');
  }).join('');
}

/* Put rich text into an element, safely — everything is escaped first. */
export const setRich = (el, text) => { el.innerHTML = rich(text); };
