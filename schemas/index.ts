// Zod schemas for every content type. See CLAUDE.md §4.
// Scripts and the app both import from here, so the shape is defined once.
import { z } from 'zod';

const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'ids are kebab-case: lowercase letters, digits, hyphens');
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'ISO date YYYY-MM-DD');
const nonEmpty = z.string().trim().min(1);

// ---------- Verification block (§4) ----------
export const VerificationStatus = z.enum(['draft', 'needs_review', 'verified', 'flagged']);
export const Verification = z
  .object({
    status: VerificationStatus,
    uptodateQuery: nonEmpty,
    uptodateTopicTitle: z.string().optional(),
    reviewer: z.string().optional(),
    reviewedOn: isoDate.optional(),
    notes: z.string().optional(),
    guidelineRefs: z.array(nonEmpty).optional(),
    highRisk: z.boolean().optional(), // §7.5: any number, dose or cutoff
  })
  .strict()
  .refine((v) => v.status !== 'verified' || (v.reviewer && v.reviewedOn), {
    message: 'verified items need reviewer and reviewedOn',
  });
export type Verification = z.infer<typeof Verification>;

// ---------- Blueprint (§4.1) ----------
export const BlueprintTopic = z
  .object({
    id,
    name: nonEmpty,
    parentGroup: z.string().optional(), // the PDF heading the topic sits under
    examples: z.array(nonEmpty).optional(), // the PDF's sub-bullets
    pdfPage: z.number().int().positive().optional(), // required once source.transcribed is true
    genSurg: z.boolean(), // in the app's general-surgery scope (CLAUDE.md §6)
  })
  .strict();
export type BlueprintTopic = z.infer<typeof BlueprintTopic>;

const pdfPage = z.number().int().positive().optional();

export const ContentCategory = z
  .object({ id, name: nonEmpty, weightPct: z.number().min(0).max(100), pdfPage, topics: z.array(BlueprintTopic) })
  .strict();

export const TaskCategory = z
  .object({ id, name: nonEmpty, group: z.string().optional(), weightPct: z.number().min(0).max(100), pdfPage })
  .strict();

export const Blueprint = z
  .object({
    source: z
      .object({
        title: nonEmpty,
        effective: nonEmpty,
        file: z.string().optional(),
        transcribed: z.boolean(), // false until Phase 1 transcribes the PDF
        transcribedOn: isoDate.optional(),
      })
      .strict(),
    scope: z.string().optional(),
    contentCategories: z.array(ContentCategory).min(1),
    taskCategories: z.array(TaskCategory).min(1),
    professionalPractice: z
      .object({ id, weightPct: z.number(), pdfPage, subtopics: z.array(BlueprintTopic) })
      .strict(),
    notes: z.array(z.string()),
  })
  .strict();
export type Blueprint = z.infer<typeof Blueprint>;

// ---------- Coverage targets (§6) ----------
export const CoverageTargets = z
  .object({
    enforce: z.boolean(), // when true, coverage failures fail the build
    bankTotalMin: z.number().int(),
    genSurgTopicMinQuestions: z.number().int(), // every in-scope blueprint topic
    finalExamTaskTolerancePct: z.number(), // final exam task mix vs blueprint task weights (Phase 7)
    taskWeightTolerancePct: z.number(), // bank task mix vs blueprint task weights
    pediatricPct: z.object({ min: z.number(), max: z.number() }).strict(),
    surgicalPctMin: z.number(),
    answerLetterPct: z.object({ min: z.number(), max: z.number() }).strict(),
  })
  .strict();
export type CoverageTargets = z.infer<typeof CoverageTargets>;

// ---------- Topic (§4.2) ----------
const Setting = z.enum(['inpatient', 'outpatient', 'OR', 'ED']);
const QA = z.object({ q: nonEmpty, a: nonEmpty }).strict();

export const Topic = z
  .object({
    id,
    title: nonEmpty,
    week: z.number().int().min(1).max(4),
    days: z.array(z.number().int().min(1).max(20)).min(1),
    blueprintTopicIds: z.array(id).min(1),
    setting: z.array(Setting).min(1),
    pediatric: z.boolean(),
    summary: nonEmpty.refine((s) => s.split(/\s+/).length <= 120, 'summary must be ≤120 words'),
    keyPoints: z.array(nonEmpty).min(5).max(10),
    presentation: z.array(nonEmpty),
    workup: z.array(nonEmpty),
    management: z.array(nonEmpty),
    complications: z.array(nonEmpty),
    pimpQuestions: z.array(QA).min(5).max(10),
    pearls: z.array(nonEmpty),
    localProtocol: z.string().optional(), // §4.6
    verification: Verification,
  })
  .strict();
export type Topic = z.infer<typeof Topic>;

// ---------- Question (§4.3) ----------
export const Letter = z.enum(['A', 'B', 'C', 'D', 'E']);
export type Letter = z.infer<typeof Letter>;
export const LETTERS = Letter.options;

export const Question = z
  .object({
    id,
    stem: nonEmpty,
    options: z.array(z.object({ key: Letter, text: nonEmpty }).strict()).length(5),
    answer: Letter,
    explanation: nonEmpty,
    distractorRationale: z.partialRecord(Letter, z.string()), // one entry per wrong option
    contentCategoryId: id,
    blueprintTopicId: id,
    taskCategoryId: id.optional(), // required except for Professional Practice, which has no task area (PDF p. 1)
    topicId: id.optional(), // breadth questions may have no rotation topic page
    week: z.number().int().min(1).max(4),
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    pediatric: z.boolean(),
    surgical: z.boolean(),
    tags: z.array(z.string()),
    verification: Verification,
  })
  .strict()
  .superRefine((q, ctx) => {
    const keys = q.options.map((o) => o.key).join('');
    if (keys !== 'ABCDE') ctx.addIssue({ code: 'custom', message: `options must be keyed A–E in order, got ${keys}` });
    for (const L of LETTERS) {
      if (L === q.answer) continue;
      if (!q.distractorRationale[L]?.trim())
        ctx.addIssue({ code: 'custom', message: `distractorRationale.${L} is missing` });
    }
    const text = [q.stem, ...q.options.map((o) => o.text)].join(' ');
    if (/\b(all|none) of the above\b/i.test(text) || /\bEXCEPT\b/.test(text) || /\bof the following\b[^?]*\bexcept\b/i.test(q.stem))
      ctx.addIssue({ code: 'custom', message: 'avoid "except" and "all/none of the above" items (§4.3)' });
  });
export type Question = z.infer<typeof Question>;
export const QuestionFile = z.array(Question);

// ---------- Mock oral case (§4.4) ----------
export const RubricDomain = z.enum(['Data gathering', 'Diagnosis', 'Management', 'Complications', 'Communication']);

export const OralStage = z
  .object({
    id,
    examinerPrompt: nonEmpty,
    revealOnRequest: z.array(z.object({ label: nonEmpty, content: nonEmpty }).strict()).optional(),
    expectedElements: z.array(nonEmpty).min(1),
    criticalActions: z.array(nonEmpty),
    dangerousActions: z.array(nonEmpty),
    branches: z.array(z.object({ ifStudent: nonEmpty, goTo: id }).strict()).optional(),
    followUpPimps: z.array(QA),
  })
  .strict();

export const OralCase = z
  .object({
    id,
    title: nonEmpty,
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    durationMin: z.number().int().min(10).max(15),
    blueprintTopicIds: z.array(id).min(1),
    topicIds: z.array(id),
    stages: z.array(OralStage).min(1),
    rubric: z.array(z.object({ domain: RubricDomain, maxPoints: z.number().int().positive() }).strict()).min(1),
    debrief: nonEmpty,
    verification: Verification,
  })
  .strict()
  .superRefine((c, ctx) => {
    const ids = new Set(c.stages.map((s) => s.id));
    for (const s of c.stages)
      for (const b of s.branches ?? [])
        if (!ids.has(b.goTo)) ctx.addIssue({ code: 'custom', message: `stage ${s.id} branches to unknown stage ${b.goTo}` });
  });
export type OralCase = z.infer<typeof OralCase>;

// ---------- Instrument (§4.5) ----------
export const Instrument = z
  .object({
    id,
    name: nonEmpty,
    aliases: z.array(z.string()),
    category: z.enum(['cutting', 'grasping', 'clamping', 'retracting', 'suturing', 'suction', 'stapling', 'laparoscopic', 'other']),
    description: nonEmpty,
    commonUses: z.array(nonEmpty).min(1),
    handlingTips: z.array(nonEmpty),
    svg: z.string().optional(), // file name in content/instruments/svg/
    photo: z.string().optional(), // file name in content/media/ (owner-supplied only)
    quizable: z.boolean(),
    verification: Verification.optional(),
  })
  .strict();
export type Instrument = z.infer<typeof Instrument>;
export const InstrumentFile = z.array(Instrument);

// ---------- Suture and knot reference (Phase 2; content/instruments/suture-guide.json) ----------
const GuideEntry = z
  .object({
    id,
    name: nonEmpty,
    aliases: z.array(z.string()).optional(),
    svg: z.string().regex(/^[a-z0-9-]+\.svg$/).optional(), // original illustration in content/instruments/svg/
    facts: z.array(nonEmpty).min(1),
  })
  .strict();
export const SutureGuide = z
  .object({
    id,
    title: nonEmpty,
    intro: nonEmpty,
    sections: z
      .array(z.object({ id, title: nonEmpty, intro: z.string().optional(), entries: z.array(GuideEntry).min(1) }).strict())
      .min(1),
    verification: Verification,
  })
  .strict();
export type SutureGuide = z.infer<typeof SutureGuide>;

// ---------- Pre-case card ----------
// One phone screen per common operation, read in the minutes before scrubbing: key steps, anatomy, likely attending questions.
export const PreCaseCard = z
  .object({
    id,
    title: nonEmpty,
    topicIds: z.array(id).min(1), // topic pages it draws on; the topic page links back to the card
    steps: z.array(nonEmpty).min(4).max(7),
    anatomy: z.array(nonEmpty).min(2).max(4),
    attendingQuestions: z.array(QA).min(3).max(5),
    verification: Verification,
  })
  .strict();
export type PreCaseCard = z.infer<typeof PreCaseCard>;

// ---------- Night case ----------
// A made-up patient with one of the core general surgery conditions, worked through at home the night after the student
// sees a real case. Each step adds findings, asks the student to write a short answer, then shows the model answer as a
// checklist. Built only from the app's topic pages, so topicIds name the pages it draws on.
export const NightCaseStep = z
  .object({
    id,
    title: nonEmpty,
    findings: z.array(nonEmpty).optional(), // new information shown at the start of the step
    prompt: nonEmpty,
    modelAnswer: z.array(nonEmpty).min(2).max(8),
  })
  .strict();
export const NightCase = z
  .object({
    id,
    title: nonEmpty,
    condition: nonEmpty, // short name shown in lists, e.g. "Acute cholecystitis"
    topicIds: z.array(id).min(1),
    patient: nonEmpty, // one or two sentences that open the case
    steps: z.array(NightCaseStep).min(5).max(9),
    verification: Verification,
  })
  .strict()
  .superRefine((c, ctx) => {
    const ids = c.steps.map((s) => s.id);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', message: 'step ids must be unique' });
  });
export type NightCase = z.infer<typeof NightCase>;

// ---------- Curriculum (§5) ----------
// An original teaching diagram (SVG in content/figures/), drawn for the app; sourceRefs credit the ideas it adapts.
export const Figure = z
  .object({
    id,
    title: nonEmpty,
    svg: z.string().regex(/^[a-z0-9-]+\.svg$/), // file name in content/figures/
    alt: nonEmpty, // full text description for screen readers
    caption: nonEmpty,
    sourceRefs: z.array(nonEmpty).min(1),
  })
  .strict();
export type Figure = z.infer<typeof Figure>;

export const CurriculumDay = z
  .object({
    day: z.number().int().min(1).max(20),
    title: nonEmpty,
    focus: nonEmpty,
    topicIds: z.array(id),
    readingMinutes: z.number().int().nonnegative(), // 0 on a test-only day, like the Week 4 final exam day
    quiz: z.object({ todayCount: z.number().int(), spiralCount: z.number().int() }).strict(),
    pimpCount: z.number().int(),
    verifyTask: nonEmpty.optional(), // "Verify one fact in UpToDate" task; filled in during content phases
    exam: z
      .object({
        id,
        title: nonEmpty,
        questionCount: z.number().int().positive(),
        questionIds: z.array(id).optional(), // fixed question set, so every student sits the same exam
      })
      .strict()
      .optional(),
    oralIds: z.array(id).optional(),
    tools: z.array(z.enum(['instruments', 'flashcards', 'sutures'])).optional(), // in-app references for the day
    figures: z.array(Figure).optional(), // teaching diagrams shown on the day page
  })
  .strict();

export const CurriculumWeek = z
  .object({ week: z.number().int().min(1).max(4), title: nonEmpty, days: z.array(CurriculumDay).min(1).max(5) })
  .strict();
export type CurriculumWeek = z.infer<typeof CurriculumWeek>;
