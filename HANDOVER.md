# Handover: the Stand app (Stand Practice): everything the new chat needs to know

Written on 7 December 2026 by the previous chat. It took over a very long conversation (weeks of work, builds up to 1079).
**New chat: read this WHOLE document before doing anything.** It holds every rule, decision, path, procedure and open task. The user should not have to explain anything again.

---

## 0. What Paulo (the user) has to do now

1. **Open a new chat** in Claude (the same kind of chat as this one, with a workspace and access to GitHub).
2. **Attach this file** (`PASSAGEM_Stand.md`) and write only: *"Lê este documento todo e segue-o. Começa pelo ponto 1 da secção 9."*
3. **Attach the photos again**, because the new chat cannot see this chat's photos:
   - the photos of **our scanner** (green outline, Review screen with a page and a half, the smudged result);
   - the photos of **Genius Scan** (orange outline on exactly one page, clean white result);
   - the **original photos** you took (the open book, the score on the iPad screen), if you still have them on your phone. These are what the new chat will test the cleaning on.
4. When the new chat asks to **add the GitHub repository**, accept. The repository is `Standmusicapp2026/stand-practice2`. It needs write access ("push").
5. **The first thing you will get** is screenshots of the tool bubbles (metronome, drone, video) and the set/passage bubble on iPad and iPhone. Answer which one you want (see 9.1).
6. **On the iPad, after each build:** test what the changelog lists and send photos of whatever is wrong.
7. **Answer two old questions** that are still open (section 9.4):
   - Which testers are still getting emails from TestFlight? Ideally send the subject line and build number of an email.
   - A screenshot of the "Tocar" button on top of the set card names, if it still happens.

---

## 1. Who the user is and how to talk to them

- **Paulo Andrade.** A professional cellist doing the Master Performance at HSLU (Lucerne). He lives in Zürich, teaches cello and composes. **He is a musician, not a programmer.**
- He built **Stand**, an app like forScore (scores, markings, page turning, practice tools), with Claude. On the App Store it is called **"Stand Practice"**; on the home screen it is "Stand". It is now on **TestFlight** with beta testers and close to the App Store launch. The goal is to beat forScore.
- **Language:** reply ALWAYS in **European Portuguese**, informally with **"tu"** (never "você"). Write simply and clearly, with no unexplained technical jargon.
- He gives feedback with photos and dictated messages. Dictation produces odd words: "chat" can mean "set", "TextWrite" means "TestFlight", "Cloud" means "Claude". Interpret them sensibly and, if in doubt, ask with a photo or mockup.
- He pays about 80/month and finds that a lot. **Keep usage low:** at most ONE task in the background alongside the main work. No swarms of agents.
- He is demanding about quality. At the end he said: *"estás a começar a fazer as coisas à toa sem profissionalismo e qualidade, por favor tem cuidado com isso!"* He is right; see section 10.
- He wants Claude to give opinions and suggest better ways ("he's a musician, not technical"), but **to approve the look of anything new before it is built**.

---

## 2. Permanent rules (ALL of them are in force)

1. **Never stop improving Capture and Studio.** He says it all the time. Even while doing other things, always keep something moving on them.
2. **Compose and Notebook** must be at a professional level (Canva/MuseScore quality, editorial style, not childish).
3. **Test on iPad and iPhone, portrait AND landscape**, before saying something is done.
4. **Every build has a Portuguese changelog** with a clear list of **what to test** (format in section 8).
5. **Warn before any radical change** to how the app behaves. **NEVER break what works.**
6. **Never write "AI"** (or "IA") anywhere the user sees in the app.
7. **Before building anything new or visual, send photos/mockups for approval.**
8. **Only the `testflight` branch makes builds** for TestFlight.
9. **Before shipping**, all of these must pass: the Chromium suite, the WebKit subset and the simulator test (simtest). See section 5.
10. **Bump `VERSION` in `sw.js`** every time a build ships (it is now `stand-v57`).
11. **Commits** end with these two lines:
    ```
    Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
    Claude-Session: <the new chat's session link>
    ```
    (The old one was `https://claude.ai/code/session_01MdcEQbT8oXvGaJ431rwsoL`. Use whatever line the new chat's system gives.)
12. Commit messages are in **English**, describing what the user notices (that has been the repo's style).
13. On the finger: **a finger always turns pages / moves the score** unless the hand/finger-drawing button is on.
14. Capture (reading scores) works **inside the app, offline**. No cloud. The model is NetEase's **TrOMR** (Apache-2.0), not homr (AGPL).
15. The goal for Studio and Capture is **at most 0.1% errors** in everything (bars, notes, following).

---

## 3. Security and privacy (verbatim; break none of them)

- **Never put secrets** (the Apple `.p8` key, tokens, passwords) in the chat or in the repo. The Apple keys live in the GitHub Actions **Secrets**. Leave them alone.
- The user's **email** is for identification only. **Never send it to external services.**
- **`Teste_scan.pdf` is a personal letter.** Never commit it, and never use it in fixtures or tests.
- **Downloaded media and test data are never committed.** MusicNet audio stays outside the repo.
- Mutopia sources and the title corpus stay outside the repo. Only `js/mutopia.json` is committed.
- The corpus stays outside the repo (it was in `/home/claude/corpus`).
- An old test photo, `grade_face.jpg`, shows a public figure. **Never show screenshots with it.** The `gradetest.py` and `edtools.py` tests still point to it; replace it with an image of no one if you need those tests.
- **Never use a broad `pkill`** (it killed the test servers and other processes). Kill by specific PID.
- **Don't copy real people or brands** from the reference images the user sends (e.g. Genius Scan: copy the quality, not the design or the brand).
- The user's attachments (photos, videos, PDFs) are **never committed**.
- The support email **standmusicapp2026@gmail.com** is public. It appears on the website and in the app's Settings. That is fine.
- **The repository is PUBLIC** (it was made public so the builds run on free minutes). Everything committed is visible to the world.

---

## 4. Access: repository, branches, builds

### Repository
- **GitHub:** `Standmusicapp2026/stand-practice2` (public). In the new chat, add it with **push** access.
  - Git now says "This repository moved" to `standmusicapp2026/stand-practice2` (lowercase). That is fine; it works either way.
- Website: a separate repo, `stand-site`, published by Render at https://stand-music.onrender.com/.
- The `pacello1103-png` account is a collaborator (the old account).

### Branches that matter
| Branch | What it is |
|---|---|
| `ui-polish` | **The main work branch.** Latest commit: `ce59ab7` (bubble fix, NOT yet in a build). |
| `ai-simtest` | Pushing here runs the **simulator test** on a Mac in GitHub Actions (`.github/workflows/ai-simtest.yml`). It always gets the same commit as `ui-polish`: `git push origin HEAD:ui-polish HEAD:ai-simtest`. |
| `testflight` | **Pushing here builds the app and sends it to TestFlight** (`testflight.yml`, on `macos-15-intel`). Build number = `run_number + 1000`. The last one was run 79 = **build 1079** (7 Dec, 08:01 UTC, success). |
| `devtools` | **Created now for you:** all the test scripts, the benchmark and the ship script, plus a copy of this document. Media and data are NOT there (see section 5). |
| `main`, `stand-2*`, `ai-lab` | `ios.yml` makes an IPA (old Sideloadly route). Not used for TestFlight. |
| `simtest` | The older simulator test (`simtest.yml`, 20–30 min). |

### How a build is shipped (the procedure in use)
The template was `work/ship_tpl.sh` (it is in the `devtools` branch). In short:
1. All tests pass locally (section 5).
2. Bump `VERSION` in `sw.js` and commit on `ui-polish`.
3. `git push origin HEAD:ui-polish HEAD:ai-simtest`.
4. Wait until the GitHub Actions `ai-simtest` run for that SHA ends **success**. Poll with `gh run list -b ai-simtest --json databaseId,headSha` and `gh run view <id> --json status,conclusion`. Don't use `gh run watch`.
5. In a **separate worktree** (it was `/home/claude/tffix`): `git fetch origin testflight`, `git checkout origin/testflight`, then `git checkout <SHA> -- .`, `git add -A`, and commit with the build's message.
   - So `testflight` gets a single commit per build, holding the full content of `ui-polish`.
6. `git push origin HEAD:testflight`, then follow the `testflight` run until it ends **success**.
7. Send the user the Portuguese changelog with the build number.
- Background tasks die when the environment pauses. Make long waits in the **foreground** with a `timeout` under 10 minutes, repeated as needed.
- Testers no longer get an email for each build (commit `a896842`, 4 Dec). The user says some people still get emails. This is pending; see 9.4.

---

## 5. Test environment (rebuild it at the start)

### Setup
```bash
git clone https://github.com/Standmusicapp2026/stand-practice2 /home/claude/ui && cd /home/claude/ui && git checkout ui-polish
git clone -b devtools https://github.com/Standmusicapp2026/stand-practice2 /home/claude/devtools
cp -r /home/claude/devtools/tools /home/claude/tools
mkdir -p /home/claude/work/t && cp /home/claude/devtools/work/* /home/claude/work/
cp -r /home/claude/devtools/omreval /home/claude/omreval
pip install --break-system-packages playwright pillow numpy opencv-python-headless scipy music21
python3 -m playwright install --with-deps chromium webkit
```
- The scripts expect these absolute paths: `/home/claude/ui` (the app), `/home/claude/tools` (tests), `/home/claude/work` (output; `SP=/home/claude/work`). Keep them, or fix them with `sed`.
- **Test servers** (run from `/home/claude/ui`): `python3 -m http.server 8765` and `python3 -m http.server 8836`. **They die often; check them and restart them.**

### Chromium suite
- `bash /home/claude/tools/runall.sh` writes the summary to `/home/claude/work/t/_summary.txt`. It has about 120 tests and ends with `... shapeedit runscrub intoan bookscan`.
- **Failures already known before this round, which are not regressions:** turnstress, phscores, orchstress, ocrtitle, pianopick, playfile, keyreal, newbits, nbpan, recspool, stress. **blackthumb fails now and then.** Any NEW failure must be fixed before shipping.
- Some tests take a size via `SIZE=ipadP|ipadL|iphone` (e.g. `runscrub.py`, `dockrun.py`).

### WebKit subset (iPad Safari is WebKit)
```bash
bash /home/claude/tools/wksnap.sh /home/claude/ui /home/claude/wwwsnap
rm -rf /home/claude/wwwsnap/__corpus /home/claude/wwwsnap/_pens
cd /home/claude/wwwsnap && python3 -m http.server 8837 &
BR=webkit PORT=8837 python3 /home/claude/tools/<test>.py
```
(`wksnap` makes a copy where `db.js` stores Blobs as bytes, because Linux WebKit doesn't keep Blobs in IndexedDB. Only in the copy.)

### Simulator
- Push to `ai-simtest`. It runs on a GitHub Mac (`macos-26`) inside the real app with the native code. This is the only place to check Swift code compiling and running, apart from the user's iPad.

### Studio/Capture benchmark
- `WWW=/home/claude/ui PORT=8766 [ONLY=..] [OUTJ=..] python3 /home/claude/omreval/tools/realbench.py mntrscan|mntr`
- Barline debugging: `work/bardbg.py`.
- **WARNING:** the benchmark DATA (`omreval/mntr`, `mntrscan`, MusicNet, ASAP, about 1.3 GB, plus `/home/claude/corpus` at 1.4 GB) **did not travel**. It is downloaded data and cannot go in the repo. The scripts that made it are in `omreval/tools` (`mkmusicnet.py`, `mkasap.py`, `fixasap*.py`). Rebuild it, outside the repo, only when you come to Studio/Capture.

### Useful helper scripts (in `devtools/work`)
- `dockrun.py` shows the bubbles and measures where they are (`SIZE=...`) and saves `dockrun_<SIZE>.png`.
- `langaudit.py` checks texts cut off in every language and takes photos.
- `ptlook.py` takes Portuguese screenshots.
- `cutdbg.py` debugs the book-spine cut.
- `ship_tpl.sh` is the ship template.

---

## 6. Map of the code (in `/home/claude/ui`)

| File | Lines | What it is |
|---|---|---|
| `js/main.js` | ~17,900 | Almost everything: screens, library, sets, page bar, dock, winks, settings. |
| `css/app.css` | ~3,430 | All the styles. |
| `js/studio.js` | ~5,400 | **Studio** (follows a video or audio along the score, bar by bar). |
| `js/omr.js` | ~4,900 | **Capture** (reads the score: staves, bars, notes), plus `omr-marks.js`. |
| `js/scan.js` | ~860 | Cleaning and straightening scanned pages: `cleanPage` (l.437), `trimEdges` (582), `finishPage` (662), `cutAtSpine` (687), `spineLine` (722), `unbendStaves` (775). |
| `js/review.js` | | The Review screen after scanning: `giveShape` (l.77); the spine cut at l.104 (`__spineCut ?? 1`); the curl straightening at l.119, **switched off** (`__curl ?? 0`). |
| `ios/Stand/PageScanner.swift` | ~590 | **The native scanner (camera).** Live detection in `captureOutput` (l.~208: `VNDetectDocumentSegmentationRequest`, then `oneSheet`, falling back to `VNDetectRectanglesRequest`), smoothing in `track`, `shoot`/`shotQuad` (~344), `oneSheet` (380), `refine` (416), `straighten` (435, `CIPerspectiveCorrection`), `toView` (577). It writes `-flat.jpg`/`-scan.jpg`, which open in Review (`openReview`). |
| `ios/Stand/App.swift` | ~1,680 | The native app (WKWebView), winks (`lookHead`, `lookGaze`, `lookSince`, `away`) and the bridges. |
| `js/lang/*.json` | | Translations: de, es, fr, it, ja, ko, nl, pl, pt-BR, pt-PT, ru, zh-Hans. |
| `sw.js` | | Offline cache. `VERSION = 'stand-v57'`. |
| `vendor/` | | pdf.js, onnxruntime (`ort`), `tromr`, `basicpitch`, `mediapipe`, `tf`, fonts and sounds. |

**Dock (tool bubbles):**
- `css/app.css` l.346 `.dock` (iPhone: `bottom: safe-area + 52px`).
- l.2619 `body:not(.phone) .dock` (iPad: `bottom: max(safe-area,16px) + 12px`).
- A dock pill is **50 px tall in portrait and 42 px in landscape**.
- The set pill is `.run-pill` (l.2928–2933). JS sets `--run-h` from the height of `#runPill` and the `run-on` and `dock-on` classes (main.js ~l.13518–13520).

---

## 7. State of the builds (latest first)

| Build | What it had |
|---|---|
| **not shipped** (`ce59ab7`) | **Tool bubbles** back a few mm from the bottom during sets/passages. iPad: the set bubble centred on the same line. iPhone: the set bubble just above when another bubble is open. **Needs the user's approval (9.1).** |
| 1079 (`09c4b84`) | Sets: the score keeps its full size and the set bubble sits over its bottom-right corner. The page bar has a fixed size. Short words instead of shrinking text (Timer in pt/es, Prises, Zähler, Schreiben, Tuner in nl). Scanner: keeps the outline that was aimed at when the photo finds more around it. |
| 1078 | Book spine cut also as a thin dark line, even slanted, at most 1/3 of the page. |
| 1077 | **Stricter winks** (head <30°, eyes <28°, held for 0.6 s), a dot per selected part, the green outline never off the screen, and the label shrink (later reverted, the user hated it). |
| 1076 | Winks loosened (**A MISTAKE**: pages turned while not looking) and a first book scan. |
| 1075 | A set's page number counts the whole set. |
| 1074 | Capture: a barline next to a flag tip or eighth rest is kept. |
| 1073 | Intonation analysis in the tuner ("Ver análise"). |
| 1069 / v50 | The notebook "real drawing materials" were **reverted**: the user went back to the drawing from 1069. |

---

## 8. Changelog format (each build)

In Portuguese, simple, with "tu". Example of the structure:

```
Build 10XX — o que mudou
• [Área] o que mudou, em palavras de músico (sem jargão)
• ...

O que testar
1. Abre ... e faz ... → deve acontecer ...
2. ... (em iPad retrato e paisagem, e no iPhone)
```

Always say what was **not** done yet or what is still to be confirmed.

---

## 9. OPEN TASKS, in order of priority

### 9.1 FIRST: the tool bubbles (metronome/drone/video) and the set/passage bubble

**History:**
- It had been decided that the tool bubbles sit **a few mm from the bottom of the screen** (not stuck to the edge).
- During sets/passages they **went up**. The cause was a rule from 27 Nov (commit `7291a94`), `body:not(.phone).run-on .dock { bottom: ... var(--run-h) + 16px }`. It lifted the dock to make room for the set bubble.
- When the set bubble was moved over the score (build 1079), that rule should have been removed and wasn't.
- The user asked "porquê?" and wants it clearly fixed. It is fixed in `ce59ab7`.

**State of `ce59ab7`**, measured with `dockrun.py` (left, top, right, bottom in px):

| Size | Set bubble | Metronome bubble |
|---|---|---|
| iPad portrait (820×1180) | 619, 1110, 808, 1144 | 336, 1102, 484, 1152 |
| iPad landscape | 979, 754, 1168, 788 | 516, 750, 664, 792 |
| iPhone (390×844) | 189, 700, 378, 734 | 121, 742, 269, 792 |

- On the iPad the two bubbles have their centres on the same line.
- On the iPhone they would overlap side by side, so the set bubble went **just above** when a tool bubble is open.

**The user's latest instruction** (dictated, verbatim):
> "mostrar-me no ecrã a bolha à distância, e eu não quero depois a bolha do chat [= set] que diz o nome da obra ou a passagem que fique por cima, porque não vai tapar as linhas."

Earlier he had said: *"a bolha dos sets/passagens tem de ficar nessa mesma linha, alinhada com a base ou centrada com as outras bolhas"*.

Likely reading: he **does NOT want the set bubble stacked above** the others (as it is now on the iPhone). It must be **on the same line**, and it is fine for it to sit over the score because it doesn't cover the staff lines. The new chat must:
1. Make **screenshots** (iPad portrait, iPad landscape, iPhone portrait, iPhone landscape) with metronome + drone + video open AND a set running. Show the **distance from the bottom** and the set bubble.
2. On the iPhone, propose 2 options **on the same line**, with photos. For example:
   - (a) a shorter set bubble (just "‹ 2/5 ›" or the short name) at the right, on the line of the others;
   - (b) the tool bubbles moved to the left and the set bubble at the right, on the same line.
   Let him choose.
3. Confirm **base or centre** alignment with him (he accepted either).
4. Only then commit, test (runall + WebKit + simtest) and ship.
5. Also check: **without** any tool bubble open, the set bubble sits at its normal place, and nothing covers the page bar.

### 9.2 THE SCAN: "resolve it once and for all" (the big task)

**Reference: Genius Scan.** The user sent photos comparing the two. Genius:
- shows an **orange outline that fills exactly ONE page** and is **steady**;
- produces a **clean page**: white background, black ink, no stains.

**Ours today (build 1079), as the user describes it:**
1. **It takes a page and a quarter or a page and a half** instead of one page (open book, or the score on an iPad screen with the edge of the next page).
2. **The green outline wanders all the time** (it jitters and jumps). Genius's is steady.
3. **The result is smudged and dirty:** patterned noise (moiré, when photographing a screen), grey speckles, stains, a background that isn't white.
4. Earlier (06/07 Dec): **it doesn't whiten the page, doesn't straighten it, and can't take one page of an open book** (a photo from the side, one page on each side).

**How the pipeline works today:**
- **Camera (Swift, `PageScanner.swift`):**
  - Every 0.1 s, `VNDetectDocumentSegmentationRequest` runs. It often finds the **whole** spread or screen as one "document".
  - `oneSheet` looks for rectangles of page shape inside it and keeps the one nearest the centre.
  - Failing that, `VNDetectRectanglesRequest` is used.
  - Smoothing in `track`: the median of the last 5 per corner, ignoring small tremors.
  - On the shot, `shotQuad` is the averaged outline. `straighten` does the segmentation again on the full photo, then `oneSheet`, `refine` (a rectangle accepted only if d<0.015 and its area is between 0.94 and 1.06 of the hint) and `CIPerspectiveCorrection`.
  - The hint is kept if what is found is more than 1.25× its area.
  - `toView` keeps the corners on screen.
- **Review (JS, `review.js` + `scan.js`):** `giveShape` → `cutAtSpine` (the dark valley of the spine, or `spineLine` = a thin slanted line through the whole height; cuts at most 35%) → skew → bend/unbend → `cleanPage` (contrast, `white 0.86`, `black 0.06`, sharpen 1.4) → `trimEdges` → `finishPage`.
- The `unbendStaves` curl straightening is **switched off**: on a real photo it made the staff lines wavy.

**What went wrong before (don't repeat it):**
- It was tested on **synthetic** photos. On the user's real photos it failed. **Test ONLY with the user's real photos** (ask for them; section 0, step 3).
- Small fixes were stacked one on another without measuring. The result is fragile code.

**Proposed plan.** Present it to the user before building; it is a big change.
1. **Option A, worth trying first:**
   - Apple's own scanner, `VNDocumentCameraViewController` (VisionKit, the one in Notes and Files). It finds the page, keeps the outline steady, straightens and cleans, with quality close to Genius Scan.
   - Cost: the camera screen becomes Apple's (less control over the look), and an open book still needs our spine cut afterwards.
   - **It's a radical change: warn him and show photos/mockups first.** Test it in simtest and send a TestFlight build for him to compare against Genius.
2. **Option B, improve ours properly:**
   - **One page:**
     - In the frame, look for the **spine/gap** between pages (a long vertical line or valley) and for each page's edges.
     - Choose the page the camera points at (the one nearest the centre).
     - The quad must have a page's proportions (A4 / score paper, about 1:1.29–1:1.41).
     - Reject quads covering 1.25–1.5 pages: an aspect ratio too wide means two pages.
   - **Steady outline:**
     - Exponential filter or Kalman per corner, with hysteresis: the outline only "jumps" if the new quad stays different (IoU < 0.85) for 3–4 frames in a row.
     - Lock once steady. Detection at 10–15 Hz.
     - Consider `VNTrackRectangleRequest` to follow the quad between detections.
   - **Clean:** replace `cleanPage` with a known method:
     1. Estimate the background (a large median blur, or a morphological closing at ~1/30 of the width) and **divide** the image by the background. This flattens the light and shadows.
     2. Apply a small blur (σ≈1–1.5 at full resolution) **before** binarising, to kill moiré from a screen.
     3. **Sauvola** binarisation (window ~1/40 of the width, k≈0.2–0.34), keeping some grey at the edges for anti-aliasing.
     4. **Despeckle:** remove isolated black components smaller than N px, keeping noteheads, dots and staccatos (min area and min size relative to the staff-line thickness, which Capture already measures).
     5. **Pure white background** (≥250) and clean margins.
   - **Measure, don't guess:** a script that takes the user's real photos and reports background std, the number of speckles and % non-white pixels outside the ink. It also saves a side-by-side **before | after | Genius**. Send those photos for approval before shipping.
3. **Everything that touches the camera can only be confirmed on the iPad.** Make a TestFlight build with **only the scanner** and a very clear "what to test" list:
   - an open book from the front and from the side;
   - a score on the iPad screen;
   - a loose sheet on a table;
   - low light.
4. **Don't break** the paths that work: Photos, Files, PDF import, and Capture reading the scanned page (run `bookscan.py`, the Capture tests and `realbench mntrscan` after the changes).

### 9.3 Capture and Studio (never stop)
- **Studio:** still misses **41 of 1012** bars in the benchmark, mostly in **fast or repeated passages**. Example: piece **1788b: 9/19**. It loses its place where the music repeats. The target is ≤0.1%.
- **Capture on scans:** misreads went from 158 to 80 in the benchmark. Keep lowering them. The latest fix was barlines next to flags or eighth rests (`omr.js` `reach`/`touch`).
- The user wants it tested on **thousands of real scores**, not tuned to one page.
- Studio must be **simple**: the app does everything by itself and only flags what may be wrong.

### 9.4 Small pending items (asked of the user, no answer yet)
- **TestFlight emails:** the user says other people still get emails. Since `a896842` no email should go out per build. Ask which email (subject and build number) and who gets it. It may be an Apple email you can't control, such as an invitation or "a new build is available" when the tester has notifications on.
- **"Tocar" button on top of the set card names:** couldn't be reproduced. Ask for a screenshot of the device, language and orientation.
- **Texts in every language:** after the "Temporizador" case (shrunk text looked horrible), the decision is **SHORT words, never shrunk text**. The user asked for **photos of similar problems in all languages**. Run `langaudit.py` on iPad portrait/landscape and iPhone in all 12 languages, and send photos of anything cut off, with the proposed short word.

---

## 10. Decisions already taken (don't change them without asking)

- **Set/practice page bar:**
  - It shows **ONLY the pages selected** for the set or session, as if it were one book. Example: Bach p.3 and Grieg p.4 means the bar has 2 pages.
  - **One grey dot per selected part**, at the start of each part. Bach p.3–4 then Grieg p.4 means a dot only where Grieg starts. (In the code today: `runStarts(segs) { return segs; }`, with a dot for each selected part.)
  - The bar is **always the same size** in any orientation and for any piece. Never shorten it beside the bubble.
  - The page number at the bottom counts the set (e.g. "3 / 5").
- **In sets/passages the score is NOT shrunk** to make room for the bubble. The bubble with the piece/passage name sits **in the corner, over the score**.
- **Labels/buttons:** never shrink text to fit. Use **short words**: "Timer" (pt-PT, pt-BR, es), "Prises" (fr Recordings), "Zähler" (de Repetitions), "Schreiben" (de Compose), "Tuner" (nl).
- **Winks:** strict. The head must be within 30° and the eyes within 28° of the camera, held for 0.6 s; there is a 350 ms wait after looking back (`wink.lookBackAt` in main.js). **Never loosen it**; the user complained that pages turned while he wasn't looking.
- **Notebook:** the drawing from 1069 stays (the "real materials" were reverted). The writing tools float over the page.
- **Compose on iPad portrait:** the note palette floats over the full-width page.
- **Tuner and intonation analysis** (1073): clear, useful information; a blue "practice drone" button; scales across the range played over a drone.
- No separate "Stand AI" app. Everything ships as **Stand Practice**.
- Pricing (the user's plan, for context): a free trial, then 25 CHF lifetime + Stand Pro; early buyers get Pro for life. **No subscriptions.**

---

## 11. Mistakes the previous chat made (and that must NOT happen again)

1. **Changing one thing and breaking another without looking:** the bubbles went up because of an old rule. → After each visual change, **photograph the whole screen** (not just the changed part) at every size.
2. **Testing the scan on synthetic photos** → it failed on real ones. → Use only the user's real photos.
3. **Loosening the winks without being asked** (1076) → pages turned on their own. → Never loosen a safety rule.
4. **Shrinking text** to make it fit → ugly. → Short words.
5. **Shortening the page bar** beside the bubble → it changed size per piece. → A fixed size.
6. **Pushing the score up** for the bubble → rejected.
7. Background tasks that die when the environment pauses → foreground waits with a timeout.
8. Too many changes without photos for approval → **always photos first** for anything visual.

---

## 12. Last state of the previous conversation

- The user asked for this document so he can continue in a new chat, because the old one was too long: details got lost in the summaries and caused regressions.
- **`ce59ab7`** (bubbles) is in `ui-polish` and `ai-simtest`, **not in a build**. It is waiting for the decision in 9.1.
- The new chat should start like this:
  1. Rebuild the environment (section 5).
  2. Do **9.1** (photos of the bubbles for approval).
  3. Ask for and study the scan photos; present the **9.2** plan (Option A vs B) with before/after photos.
  4. Then continue with Capture/Studio.
- Always reply to the user in **European Portuguese, with "tu"**, simply, with photos.
