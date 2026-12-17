# BruinBrain

Live classroom quizzes for Sheridan College. Students join from any phone with a
six-digit PIN — no app, no account.

## Run it

```bash
npm install
npm run seed     # loads the starter question banks (first time only)
npm start
```

The terminal prints two addresses:

- **Host screen** (your laptop / the projector) — `http://localhost:3000`
- **Students** — the `Same Wi-Fi` address, or the QR code on the host screen

## The home screen asks first

Every visit to the home page pops up **I'm joining** or **I'm hosting**. Nothing is
stored and no database is touched — it only decides what that page shows:

- **Joining** — PIN entry and nothing else. The nav drops Quizzes and Create.
- **Hosting** — browse and host, create a quiz, or run a poll.

Either way the **Change** link reopens the popup, and reloading asks again.

The end-of-session banner carries the real numbers — players, questions, answers
given, percent correct and top score — and drops whichever of those the session
didn't produce. A poll shows no accuracy figures because there is nothing to grade.

## Two modes

| | Game mode | Quiz mode |
|---|---|---|
| Points | Yes, scaled by speed | No |
| Leaderboard | Yes | No |
| Correct answer | Required on every question | Optional |
| Host sees | Correct answer, distribution, leaderboard | Distribution only |
| Best for | Review, revision, competition | Opinions, check-ins, confidence polls |

Students answer identically in both — same phone, same tiles, one tap.

**Run a poll** on the home screen opens the same builder with Quiz mode already
selected (`/create.html?mode=quiz`), so a poll gets every option a quiz does.

During a session students see how the class answered after each question
(switch it off with the *Results on student phones* toggle). They never see the
end-of-session class report — that is the host's screen only.

## Options

Seven toggles, set per quiz when you create it. The mode picks sensible defaults;
change any of them afterwards.

- Award points
- Show leaderboard
- Use a countdown timer (off = the host closes each question manually)
- Reveal the correct answer
- Results on student phones
- Shuffle question order
- Shuffle answer order

## Published quizzes are frozen

Once a quiz is published nobody can edit or delete it, including its author.
To make a changed version, use **Duplicate**. This is deliberate: there are no
accounts, so there is no way to tell an author from anyone else.

Two environment variables relax this:

```bash
EDIT_GRACE_MINUTES=15   # allow edits for N minutes after publishing (default 0)
ADMIN_KEY=some-secret   # enables archive + delete via the x-admin-key header
```

Archiving hides a quiz from the library but keeps its link working, so a class
mid-semester isn't broken by cleanup.

## Privacy

No accounts, no stored scores, no student names kept after a session ends.
The class report is aggregate only — "12 students picked A", never "Sarah picked A".
Nothing persists except the quizzes themselves, so there is no student data at rest.

## Starter content

Python, HTML, CSS, JavaScript, SQL and Networking — 8 questions each — plus one
example Quiz Mode poll. Library quizzes are read-only; duplicate to edit.

## Scoring (game mode)

Correct answers earn up to 1000 points, scaled by how fast the answer arrived:
`1000 × (1 − elapsed/limit/2)`. The fastest correct answer scores about 1000, the
slowest about 500. Wrong or missed answers score 0. With the timer off, every
correct answer scores the full 1000.

## Files

```
server.js          Express REST API + Socket.IO game engine
db.js              SQLite schema and queries
seed.js            Starter question banks
bruinbrain.db      Created on first run
public/
  app.css          Sheridan light theme
  brand.js         Logo mark, header, shared helpers
  avatars.js       12 original campus-themed avatars
  sounds.js        Web Audio sound engine (no audio files)
  vendor/          Bundled QR generator (no CDN needed)
  *.html           The five pages
```

## Sheridan colours

Sampled from sheridancollege.ca.

| Name | Hex | Used for |
|---|---|---|
| Dark blue | `#003767` | Headings, panels, answer tile A |
| Light blue | `#00B2CE` | Section labels, active nav, tile B |
| Lime | `#C7DA30` | Correct answers, the S tab, tile C |
| Rhodamine | `#CE2A74` | Every primary button, tile D |

A nine-stop gradient bar runs above each header and under each gradient panel —
the same device Sheridan uses under its hero.

## Requirements

Node.js 20 or newer. The database uses Node's built-in SQLite and the QR
generator is bundled, so `npm install` needs no build tools and the app works
with no internet access at all.

## Deploying to a server

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
cd ~/bruinbrain && npm install --omit=dev && npm run seed
PUBLIC_HOST=bruinbrain.sheridancollege.ca npm start
```

Set `PUBLIC_HOST` so the host screen's QR code points at the public URL instead
of the LAN address. Put Caddy or nginx in front for HTTPS.

## Bringing in questions from a file

The builder can read a Word (.docx) or PowerPoint (.pptx) file and turn it
into draft questions. Nothing is saved until the person presses save, and
everything lands in the editor first so it can be corrected.

It understands the shapes people actually write:

    1. Which keyword defines a function?       Q1. Which tag makes a link?
    A) func                                    - <link>
    B) def                                     - <a> (correct)
    C) function                                - <href>
    Answer: B                                  - <url>

and plain PowerPoint slides, where the first line of a slide is the question
and the lines under it are the answers. A question needs at least two
answers; anything with fewer is skipped and reported.

The whole document is read in one pass. Blank lines do not end a question,
because in a Word file a question, the code under it and its answers are
usually separated by blank lines and splitting on them tears the three
apart. The boundaries that do count are the answers: lettering that starts
over at A, or an unmarked line turning up once answers have begun.

Code inside a question is recognised by shape — an indent, a keyword opening
the line, an assignment, a line closing on a brace or semicolon, a bare call
— and is never mistaken for an answer. A run of it is wrapped in a code box
automatically, keeping its line breaks and indentation.

## Code in a question

Three backticks fence a block of code, which keeps every line break and all
the indentation:

    What does this print?
    ```
    x = 10
    def f():
        print(x)
    ```

The builder has an "Add a code box" button that writes the backticks, so
nobody has to know the syntax. Single backticks mark `something short`
inside a sentence.

## If someone loses connection

Every player gets a token when they join, kept in their browser tab. If the
phone sleeps, drops Wi-Fi or the page reloads, it rejoins automatically with
the same name, score and streak, and lands on whatever is happening now. A
student who was away for a question simply missed that one.

Their place is held for three minutes. Until then the question will not
close early just because they are missing, and their earlier answer does not
count towards the people still waiting.

If the tab is closed outright, the token lives in localStorage for four
hours, so opening the site again on the same phone puts them straight back.
On a different device, typing the same name claims their place back, as long
as the original connection has actually dropped. A name that is still
connected cannot be taken.

The host screen works the same way. A projector laptop that blips rejoins the
same game rather than starting a new one with a new code.

## Game codes

A code is five characters, letters and digits mixed, like `AB5SA`. The
alphabet leaves out I, L, O, 0 and 1, so nothing on the projector can be
misread from the back of a room. Students can type it in any case, and
stray spaces are ignored.
