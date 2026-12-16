# CLAUDE.md — PA General Surgery Rotation App ("Scrub In")

> Drop this file in an empty project folder and open the folder in Claude Code.
> Claude Code reads CLAUDE.md automatically. Start the first session with:
> **"Read CLAUDE.md, then do Phase 0 and stop for my review."**

---

## 1. What we are building

A mobile-first, offline-capable web app for **Physician Assistant students on a 4-week General Surgery clinical rotation**. The preceptor shares a link; students open it on their phones and "Add to Home Screen."

It does three jobs, and **the app holds all the information itself**. Claude is used only to *build* the app; students never use Claude, need no AI account, and nothing costs money to run.

1. **Curriculum.** A day-by-day 4-week program (20 weekdays) with a short daily reading, key points, and a daily quiz.
2. **Question bank and exams.** PANCE-style questions mapped to the **2025 NCCPA PANCE Content Blueprint**. Includes weekly exams and a final exam.
3. **Mock oral exams.** Staged, branching surgical cases in the style of an attending's oral board, with a scoring rubric.

All content is anchored to **UpToDate** as the source of truth.

**Owner/reviewer:** Steven (builder) plus the clinical reviewer (a practicing surgical PA), who verifies content against UpToDate.

### Non-negotiables
- **No PHI, ever.** The app stores nothing about patients and has no free-text fields meant for patient details.
- **No backend in v1.** It's a static site. Progress lives on the device (localStorage, wrapped in try/catch) and can be exported or imported as JSON. Progress reaches the preceptor by email: the app opens the student's own mail app with a filled-in `mailto:` summary, and the student presses Send.
- **No AI in the app.** No calls to Claude or any other AI service, no API keys, no copy-a-prompt features. Claude Code writes the content at build time; the shipped app is self-contained.
- **No scraped or copied licensed content.** Never paste UpToDate text, figures or images into the repo. UpToDate is linked to, not copied. All prose is written originally.
- **No copyrighted images.** Draw instrument illustrations as original SVG, or use photos the owner supplies in `/content/media/`.
- **Educational use only.** Show a visible disclaimer: this is not clinical decision support, and students follow their preceptor and institutional protocols.

---

## 2. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Build | **Vite** + **TypeScript** | Fast, simple |
| UI | **Preact** (or vanilla TS if simpler) | Small bundle for phones |
| Styling | Plain CSS with CSS variables; light and dark themes | No framework lock-in |
| Content | JSON files in `/content`, validated with **zod** | Clinicians can review diffs |
| Tests | **Vitest** | Content validation and quiz logic |
| Offline | PWA: `manifest.webmanifest` + service worker (Workbox via `vite-plugin-pwa`) | Works in OR basements with no signal |
| Single-file export | `vite-plugin-singlefile` as a second build target (`npm run build:single`) | One `.html` file to text or email |
| Hosting | **GitHub Pages** (static, deployed by GitHub Actions) | Free, shareable link |

Target: loads under 1.5 s on a mid-range phone over 4G. Total bundle under 3 MB including all content.

---

## 3. Repository layout

```
/
├─ CLAUDE.md                  ← this file
├─ content/
│  ├─ blueprint/
│  │  ├─ pance-2025.json      ← categories, topics, task areas, weights
│  │  └─ coverage-targets.json
│  ├─ curriculum/
│  │  ├─ week1.json … week4.json
│  ├─ topics/                 ← one file per clinical topic (e.g., appendicitis.json)
│  ├─ questions/              ← question bank, split by system (gi.json, cv.json …)
│  ├─ orals/                  ← mock oral cases (one file per case)
│  ├─ instruments/            ← instruments.json + /svg
│  └─ media/                  ← owner-supplied photos only
├─ schemas/                   ← zod schemas for every content type
├─ scripts/
│  ├─ validate-content.ts     ← schema and cross-reference validation
│  ├─ coverage-report.ts      ← blueprint coverage matrix (fails build if gaps)
│  └─ verification-report.ts  ← lists every unverified item
├─ src/
│  ├─ app/ (routes, state)
│  ├─ components/
│  ├─ features/ (today, curriculum, quiz, exams, orals, instruments, progress, reviewer)
│  └─ styles/
├─ reports/                   ← generated coverage and verification reports (md + csv)
└─ tests/
```

---

## 4. Content model (zod schemas)

Every clinical content object carries a **verification block**:

```ts
verification: {
  status: "draft" | "needs_review" | "verified" | "flagged",
  uptodateQuery: string,        // search phrase used to build the deep link
  uptodateTopicTitle?: string,  // title only; never copied text
  reviewer?: string,            // initials
  reviewedOn?: string,          // ISO date
  notes?: string,               // what changed after review
  guidelineRefs?: string[]      // e.g., "Tokyo Guidelines 2018", "WSES 2020"
}
```

UpToDate deep link pattern (opens in the student's own logged-in session):
`https://www.uptodate.com/contents/search?search=<encodeURIComponent(uptodateQuery)>`

### 4.1 Blueprint (`pance-2025.json`)
- `contentCategories[]`: `{ id, name, weightPct, pdfPage, topics: [{ id, name, parentGroup?, examples?, pdfPage, genSurg }] }`. All **14 organ systems**, transcribed in full.
- `taskCategories[]`: `{ id, name, group?, weightPct, pdfPage }`
- `professionalPractice`: `{ id: "prof", weightPct: 6, subtopics[] }` (7 sections, PDF pp. 20–21)
- `notes`: surgical topics are about 8–10% of PANCE, and pediatric conditions about 12–15%.

**Source:** NCCPA *PANCE Content Blueprint, effective January 2025*, saved at `/content/blueprint/source/PANCE-Blueprint-2025.pdf` (git-ignored). **Transcribed in Phase 1 (2026-12-10).** Do not edit topics from memory; re-check the PDF.

Transcription rules: a bulleted entry in the PDF is a topic and its sub-bullets are its `examples`; a heading with no bullets is itself a topic. IDs are `<category>-<name>`, with the heading added when a name repeats within a system or is generic (`gi-colorectal-obstruction`, `cv-shock-cardiogenic`).

**Scope flag.** `genSurg: true` marks the topics this app teaches (general surgery, mostly GI). Everything else is transcribed for traceability only. Topic pages, questions and orals may only use in-scope topics; `npm run validate` enforces this. To widen or narrow the scope, flip `genSurg` in the JSON.

**Professional Practice questions have no task category** (PDF p. 1 footnote): omit `taskCategoryId` on them. Every other question needs one.

Weights (checked against PDF p. 1 in Phase 1):

| Content category | % |
|---|---|
| Cardiovascular | 11 |
| Pulmonary | 9 |
| GI/Nutrition | 8 |
| Musculoskeletal | 8 |
| Infectious Disease | 7 |
| Neurologic | 7 |
| Psychiatry/Behavioral | 7 |
| Reproductive | 7 |
| Endocrine | 6 |
| EENT | 6 |
| Hematologic | 5 |
| Renal | 5 |
| Dermatologic | 4 |
| Genitourinary | 4 |
| Professional Practice | 6 |

| Task category | % |
|---|---|
| History & Physical | 16 |
| Diagnostic & Lab Studies | 10 |
| Most Likely Diagnosis | 18 |
| Health Maintenance/Education/Prevention | 11 |
| Clinical Intervention | 16 |
| Pharmaceutical Therapeutics | 15 |
| Applying Foundational Science | 8 |

### 4.2 Topic (`/content/topics/*.json`)
```ts
{
  id, title, week, days: number[],          // where it's taught; may recur for spiral review
  blueprintTopicIds: string[],              // ≥1 required
  setting: ("inpatient"|"outpatient"|"OR"|"ED")[],
  pediatric: boolean,
  summary: string,                          // ≤120 words, original prose
  keyPoints: string[],                      // 5–10 high-yield bullets
  presentation, workup, management, complications: string[],
  pimpQuestions: { q: string, a: string }[],// 5–10 rapid-fire "attending" questions
  pearls: string[],
  verification
}
```

### 4.3 Question (`/content/questions/*.json`)
PANCE style: a clinical vignette with **5 options and one best answer**.
```ts
{
  id, stem, options: [{ key: "A"…"E", text }], answer: "A"…"E",
  explanation: string,                       // why the correct answer is right
  distractorRationale: Record<"A"…"E", string>, // why each wrong option is wrong
  contentCategoryId, blueprintTopicId, taskCategoryId?,   // no task for Professional Practice (§4.1)
  topicId, week, difficulty: 1|2|3,
  pediatric: boolean, surgical: boolean,
  tags: string[],
  verification
}
```
Writing rules:
- Vignettes include age, sex, setting, history, vitals and pertinent exam/labs, and end with a single clear question ("Which of the following is the most appropriate next step in management?").
- Avoid "all of the following except" items, and avoid "all/none of the above."
- Use generic drug names only, and give lab values with units.
- Options are homogeneous (all diagnoses, all drugs, etc.).
- Spread correct answers roughly evenly across A–E. The coverage script checks this.
- Write in the style of NCCPA/NBME board items; never copy real PANCE or practice-exam items. `npm run validate` enforces or warns on:
  - error: the stem must end with a lead-in question ("…?")
  - warning: the vignette gives no age ("a 45-year-old…")
  - warning: an option uses "always"/"never"
  - warning: the correct option is much longer than the others (a testwise cue)
- Prefer lead-ins that ask for a decision: "most likely diagnosis", "most appropriate next step in management", "most appropriate pharmacotherapy", "most likely to confirm the diagnosis", "underlying mechanism".

### 4.4 Mock oral case (`/content/orals/*.json`)
```ts
{
  id, title, difficulty, durationMin: 10–15,
  blueprintTopicIds, topicIds,
  stages: [{
    id, examinerPrompt: string,        // what the "attending" says
    revealOnRequest?: { label, content }[], // e.g., labs, imaging, only when asked
    expectedElements: string[],        // what a strong answer includes
    criticalActions: string[],         // must-do items (missing one = critical fail)
    dangerousActions: string[],        // auto-fail items
    branches?: { ifStudent: string, goTo: stageId }[],
    followUpPimps: { q, a }[]
  }],
  rubric: { domain: "Data gathering"|"Diagnosis"|"Management"|"Complications"|"Communication", maxPoints }[],
  debrief: string,
  verification
}
```

### 4.5 Instrument (`/content/instruments/instruments.json`)
```ts
{ id, name, aliases[], category: "cutting"|"grasping"|"clamping"|"retracting"|"suturing"|"suction"|"stapling"|"laparoscopic"|"other",
  description, commonUses[], handlingTips[], svg?: string, photo?: string, quizable: boolean }
```

### 4.6 Local protocol note (optional, on topics)
Topics may carry an optional `localProtocol?: string` for the rotation site's own policy (e.g., its VTE or antibiotic prophylaxis protocol). Empty unless Steven supplies it.

---

## 5. Curriculum — 4 weeks, 20 weekdays

There is **spiral review**: Week 2 "bread and butter" topics come back in Weeks 3–4 through mixed quiz questions (spaced repetition: re-ask missed items at +1, +3 and +7 days).

Each day includes:
- a reading of about 10 minutes (topic summaries and key points)
- 10 quiz questions: about 7 on today's topics and about 3 spiral review
- 5 attending-style rapid-fire questions ("pimp" questions)
- a "Verify one fact in UpToDate" task with a log entry

### Week 1 — Orientation & Foundations
| Day | Focus |
|---|---|
| 1 | **OR etiquette & sterile technique**: scrubbing, gowning/gloving, sterile field, time-out, roles, what to do when you contaminate, fainting prevention |
| 2 | **Instruments I**: cutting, grasping, clamping, retractors, suction; instrument passing; Mayo stand layout |
| 3 | **Instruments II and wound closure**: needle drivers, suture types and sizes, needle types, basic knots (instrument tie, two-hand), skin closure, staplers, laparoscopic instruments and trocars |
| 4 | **Perioperative foundations**: pre-op risk assessment (ASA, RCRI), periop medication management (anticoagulants, antiplatelets, diabetes meds, steroids), NPO, VTE prophylaxis, antibiotic prophylaxis, consent |
| 5 | **Post-op foundations**: fluids and electrolytes, post-op orders, pain control (multimodal, opioid stewardship), post-op fever, wound classes and SSI, surgical anatomy of the abdominal wall. **Week 1 exam (40 Qs).** |

### Week 2 — Bread & Butter
| Day | Focus |
|---|---|
| 6 | Acute abdomen approach; **appendicitis** (adult and pediatric) |
| 7 | **Biliary**: cholelithiasis, acute/chronic cholecystitis, choledocholithiasis, cholangitis |
| 8 | **Pancreatitis** (acute/chronic) and **small bowel obstruction**/ileus |
| 9 | **Hernias** (inguinal, femoral, umbilical, ventral, incarcerated/strangulated) |
| 10 | **GI bleeding** (upper/lower), PUD and perforation. **Week 2 exam (50 Qs) + Mock Oral #1** |

### Week 3 — Breadth
| Day | Focus |
|---|---|
| 11 | **Colorectal**: diverticular disease, colorectal cancer and polyps, IBD surgical indications, ischemic bowel, volvulus/toxic megacolon |
| 12 | **Anorectal and skin/soft tissue**: hemorrhoids, fissure, abscess/fistula, pilonidal disease, hidradenitis, lipoma/epidermal inclusion cyst, necrotizing soft-tissue infection, pressure injury |
| 13 | **Breast** (masses, abscess, mastitis, cancer workup) and **endocrine surgery** (thyroid nodule, hyperparathyroidism, adrenal incidentaloma, pheochromocytoma) |
| 14 | **Vascular**: AAA, aortic dissection, PAD/acute limb ischemia, DVT/PE, varicose veins/venous insufficiency, compartment syndrome |
| 15 | **Trauma**: ATLS primary/secondary survey, shock classes, chest/abdominal trauma, burns. **Week 3 exam (50 Qs) + Mock Oral #2** |

### Week 4 — Complications, Critical Care & Integration
| Day | Focus |
|---|---|
| 16 | **Post-op complications**: anastomotic leak, wound dehiscence/evisceration, SSI, atelectasis/pneumonia, urinary retention, delirium, post-op MI/PE |
| 17 | **Surgical critical care**: sepsis, ARDS, AKI, acid–base, transfusion and reversal of anticoagulation, nutrition (enteral/TPN, refeeding syndrome) |
| 18 | **Pediatric and GU surgical emergencies**: pyloric stenosis, intussusception, pediatric hernia, testicular torsion, Fournier gangrene, cryptorchidism |
| 19 | **Esophagus, stomach and liver** (GERD, varices, Mallory-Weiss, Zenker, cirrhosis/portal hypertension, bariatric basics) and **professional practice** (ethics, consent, capacity, disclosure of errors, risk management). **Mock Oral #3** |
| 20 | **Final exam (120 Qs, timed, blueprint-weighted) + Final Mock Oral (#4, preceptor-graded)** |

---

## 6. PANCE blueprint coverage — general surgery scope

Decided 2026-12-10: **the app covers general surgery topics only**, which is mostly GI plus the surgical topics in other systems. It does not try to cover the whole PANCE.

The scope is the set of blueprint topics with `genSurg: true` (§4.1): 107 medical topics plus 4 Professional Practice sections at transcription. It follows the §5 curriculum:
- GI (biliary, colorectal, anorectal, esophageal, gastric, GI bleeding, hepatic/portal hypertension, hernias, neoplasms, pancreatic, small intestine, obesity, refeeding)
- vascular disease, shock, cardiac tamponade, post-op MI (CV); skin integrity/burns, soft-tissue infection, pilonidal, hidradenitis, lipoma/cyst (derm)
- thyroid/parathyroid/adrenal, MEN, perioperative diabetes (endo); breast disorders and neoplasms, ovarian torsion, ectopic pregnancy (repro)
- testicular torsion, Fournier gangrene, cryptorchidism, hydrocele, post-op urinary retention/UTI (GU)
- perioperative and critical care: sepsis, C. difficile, MRSA, tetanus (ID); coagulopathy, HIT, anemia, transfusion reaction (heme); ARDS, pneumonia, pleural disease, PE (pulm); fluids, electrolytes, acid–base, AKI, rhabdomyolysis (renal); delirium, TBI, spinal cord injury (neuro); chest/rib fractures, compartment syndrome (MSK)
- Professional Practice: legal/medical ethics, patient care and communication, PA role, risk management

Every in-scope topic gets at least 4 questions; the core topics also get a full topic page.

### Coverage targets (`coverage-targets.json`)
- **Question bank total:** ≥ 500 questions at v1.0 (build in batches; see phases)
- **Per in-scope topic:** ≥ 4 questions (`genSurgTopicMinQuestions`)
- **Per task category:** each task area is represented, and the bank's mix (questions with a task) is within ± 3% of blueprint task weights. The **final exam's** task mix is within ± 2%.
- **Pediatric:** 12–15% of questions
- **Surgical:** ≥ 60% of the bank is a surgical condition (`surgical: true`); the rest is the perioperative medicine that is in scope
- **Answer key balance:** each letter A–E is 16–24% of correct answers
- `"enforce": false` until Phase 6; then set it to `true` so the build fails on gaps.

### `coverage-report.ts` must output
- A **matrix** of in-scope content category × task category with question counts (Markdown and CSV in `/reports`)
- A list of **in-scope topics under the minimum**, with zero-coverage topics highlighted and PDF page numbers
- Pediatric and surgical percentages, the task mix, and the answer-key letter distribution
- A **non-zero exit code** if any minimum fails and `enforce` is true. It runs in `npm run build`.

The app also has a **Blueprint** screen: an accordion of the in-scope systems showing each student's % correct per category and task area, to show where they're weak.

---

## 7. UpToDate verification workflow

Claude Code **cannot** access UpToDate. Content is written as `draft` and checked by a human.

1. Claude Code writes the content, sets `status: "needs_review"`, fills in `uptodateQuery`, and cites the major society guideline it relied on in `guidelineRefs` (for example, Tokyo Guidelines for cholangitis/cholecystitis, Surviving Sepsis Campaign, ATLS 10th ed., ACC/AHA perioperative guideline, WSES for appendicitis/diverticulitis, ACG for GI bleed and pancreatitis). These are labels; do not quote them.
2. In the app, **Reviewer Mode** (unlocked at `?reviewer=1` plus a PIN set in config) shows every item with:
   - an "Open in UpToDate" button (deep link)
   - **Verified / Flag / Needs edit** buttons, plus a notes field
   - filters by week, topic, status and type
3. Reviewer Mode exports a `verification-log.json`. Steven drops it into `/content/verification/` and runs `npm run apply-verification`, which writes the status, reviewer, date and notes back into the content JSON.
4. `verification-report.ts` lists everything not yet `verified`. Production builds show a small "Content under review" badge on any unverified item. Unverified items stay visible, but they're labelled.
5. **Priority order for review:** drug doses and thresholds first, then management algorithms, then everything else. Claude Code should tag any item with a number, dose or cutoff `"highRisk": true` so it can be reviewed first.

---

## 8. (Removed) Claude study companion

Decided 2026-12-10: students do not use Claude. The app holds all study content itself. Do not add prompt templates, "Explain with Claude" buttons, links to claude.ai, or any AI calls. Explanations for missed questions come from the question's own `explanation` and `distractorRationale`.

---

## 9. App screens (mobile-first)

Bottom tab bar: **Today · Curriculum · Quiz · Orals · More**

- **Today:** the day number (the student sets their rotation start date and the app counts weekdays), today's readings, the quiz button, the UpToDate verify task, and a streak indicator.
- **Curriculum:** weeks → days → topic pages (summary, key points, presentation/workup/management/complications, pimp questions in flip cards, pearls, "Open in UpToDate").
- **Quiz:**
  - modes: *Daily*, *Custom* (filter by system/task/topic/week/difficulty), *Missed questions*, *Spaced review*, *Weekly exam*, *Final exam*
  - tutor mode (explanations shown immediately) vs exam mode (timed, explanations at the end; final exam 60 s per question, the PANCE pace: 5 blocks of 60 questions, 60 minutes each)
  - on review, show the explanation and the rationale for every wrong option
- **Orals:**
  - stage-by-stage case runner with a "Request data" button to reveal labs/imaging
  - self-scoring checklist against expected elements and critical actions
  - a **Preceptor mode** where the preceptor holds the phone and checks off items while the student talks
  - a score summary and debrief
- **Instruments:** a browsable library plus flashcard quiz (name ↔ picture ↔ use)
- **Progress:** % correct overall, by content category, by task category, by week; the blueprint heat map; exam history; **Export results** (JSON and a printable summary page) for the preceptor
- **More:** settings (student name, preceptor email, start date, theme, text size), **Email progress to preceptor**, disclaimer, about/sources, data import/export, reset

### Student name and progress emails (added 2026-12-10)
- The welcome screen asks for the student's name and start date; the name goes on every report.
- **Email progress:** builds a plain-text summary and opens the student's mail app via `mailto:`. It contains the name, school, rotation day, % correct on first try overall and by system, and the last 15 quiz/exam scores. No backend, nothing is sent automatically.
- **Checkpoints:** on days 5, 10, 15 and 20, Today shows a card prompting the student to send progress until they tap it. The end-of-quiz screen also offers to email the score.
- The preceptor address is `PRECEPTOR_EMAIL` in `src/app/config.ts` (public once deployed) or typed by the student in Settings.

### UX requirements
- Tap targets ≥ 44 px, readable at arm's length (base font 17 px), one-handed use
- Works fully offline after first load
- Light and dark modes; meets WCAG AA contrast
- No login, no tracking, no analytics in v1

---

## 10. Build phases (stop for review after each)

| Phase | Deliverable | Acceptance criteria |
|---|---|---|
| **0. Scaffold** | Vite+TS+Preact project, zod schemas, validation and coverage scripts, empty content dirs, PWA shell, tab navigation | `npm run dev` works; `npm run validate` passes on sample content; Lighthouse PWA installable |
| **1. Blueprint** | `pance-2025.json` transcribed from the NCCPA PDF; coverage targets | Every category, topic and task area from the PDF is present with page numbers; Steven spot-checks |
| **2. Week 1 content** | Topics for days 1–5, instruments library (≥ 40 instruments with original SVGs), suture/knot reference, 60 questions, Week 1 exam | Validation passes; all items `needs_review`; Steven/reviewer pass Week 1 in Reviewer Mode |
| **3. Week 2 content** | Topics for days 6–10, 120 questions, Mock Oral #1 (e.g., RUQ pain → cholangitis) | Same as above |
| **4. Week 3 content** | Topics for days 11–15, 120 questions, Mock Oral #2 (e.g., trauma with hypotension) | Same |
| **5. Week 4 content** | Topics for days 16–20, 120 questions, Mock Orals #3–4 (e.g., post-op day 5 fever/leak; SBO in a patient with prior surgery) | Same |
| **6. Gap fill** | Questions that bring every in-scope topic to its minimum and fix the task, pediatric and answer-key mix; set `enforce: true` | `coverage-report` exits 0 |
| **7. Exams & spaced review** | Final exam generator weighted by blueprint, spaced-repetition engine, progress dashboards | Unit tests for weighting and scheduling pass |
| **8. Reviewer workflow** | Reviewer Mode, export/apply verification, badges | Round-trip test: export → apply → statuses updated |
| **9. Polish & ship** | Accessibility pass, single-file build, deploy to GitHub Pages, QR code to the link | Works on iOS Safari and Android Chrome, offline, add-to-home-screen |

**Content generation rule:** write content in batches of no more than 25 questions or 3 topics per file change. Run `npm run validate` after each batch. Never generate a whole week in one pass.

---

## 11. Quality rules for Claude Code

- Write clinical content in **original language**, at the level of an entry-level PA. Prefer current society guidelines. If two guidelines disagree, say so in `notes` and mark the item `highRisk`.
- **Never invent citations, PMIDs or URLs.** If unsure, put the claim in `notes` for the reviewer instead of asserting it.
- Use generic drug names; give doses only where entry-level knowledge requires them, and tag those `highRisk`.
- Keep explanations short: 2–5 sentences, plus one line per distractor.
- Run `npm run validate && npm run coverage && npm test` before saying a phase is done, and paste the summary output.
- Commit after each batch with a clear message, e.g. `content(week2): biliary topics + 25 Qs`.
- If a requirement here conflicts with something Steven says in chat, follow Steven and update this file.

---

## 12. Decisions (settled 2026-12-10)

1. **App name:** Scrub In. It lives in one constant (`src/app/config.ts`) and the PWA manifest.
2. **Hosting:** GitHub Pages, deployed by a GitHub Actions workflow on push to `main`.
3. **Preceptor results:** export file only in v1 (JSON plus a printable summary). No backend.
4. **Reviewer name and initials:** still open; set in `src/app/config.ts` when known.
8. **Preceptor email:** progress emails default to Steven's address (`PRECEPTOR_EMAIL` in `src/app/config.ts`, public by Steven's choice). Students can change it in Settings.
5. **Local protocol notes:** yes, as the optional `localProtocol` field on topics (§4.6).
6. **Claude for students:** none. Claude is a build tool only (§1, §8).
7. **Scope:** general surgery topics only, mostly GI (§6). Out-of-scope blueprint topics stay in the JSON with `genSurg: false`.
