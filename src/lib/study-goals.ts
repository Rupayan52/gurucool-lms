export interface StudyGoalConfig {
  id: string;
  title: string;
  shortLabel: string;
  subtitle: string;
  badge: string;
  accentGradient: string;
  pillClasses: string;
  examLevel: string;
  negativeMarking: boolean;
  defaultDailyHours: number;
  defaultSubject: string;
  vivaTopic: string;
  vaultChapter: string;
  coachSubtitle: string;
  aiDirective: string;
  quickPrompts: {
    label: string;
    buildPrompt: (subject: string) => string;
  }[];
}

export const STUDY_GOALS: StudyGoalConfig[] = [
  {
    id: "Class 9-12 Boards",
    title: "Class 9–12 Boards",
    shortLabel: "Boards",
    subtitle: "CBSE, ICSE & State Boards",
    badge: "NCERT & Board Pattern",
    accentGradient: "from-amber-500 to-orange-500",
    pillClasses: "bg-amber-50 border-amber-200/90 text-amber-800 dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300",
    examLevel: "CBSE / ICSE Class 9-12 Boards",
    negativeMarking: false,
    defaultDailyHours: 3,
    defaultSubject: "Science",
    vivaTopic: "NCERT Core Concepts & Board Viva",
    vaultChapter: "Board High-Weightage Formulas",
    coachSubtitle: "Tailored for Board step-marking, NCERT keywords & clean derivations",
    aiDirective:
      "Student's active goal is Class 9-12 Boards (CBSE/ICSE/State). Emphasize NCERT-aligned definitions, clear step-by-step derivations that earn full board step-marking, labeled diagram tips, and exact exam keywords.",
    quickPrompts: [
      {
        label: "Board Step-Marking Plan",
        buildPrompt: () =>
          "Look at my subjects and scores, and build a calm daily study plan focused on scoring 95%+ in Board exams.",
      },
      {
        label: "5 Board MCQs",
        buildPrompt: (s) =>
          `Give me 5 NCERT / Board-exam level questions on ${s} with step-marking keywords and answers at the end.`,
      },
      {
        label: "NCERT Key Definitions",
        buildPrompt: (s) =>
          `List the most frequently asked Board exam definitions and derivations in ${s} in simple points.`,
      },
      {
        label: "Formula Cheat Card",
        buildPrompt: (s) =>
          `Give me a crisp Board exam formula and keyword revision sheet for ${s}.`,
      },
    ],
  },
  {
    id: "IIT-JEE",
    title: "IIT-JEE",
    shortLabel: "IIT-JEE",
    subtitle: "JEE Main, Advanced & Dropper",
    badge: "JEE +4/-1 Rigor",
    accentGradient: "from-sky-500 to-indigo-600",
    pillClasses: "bg-sky-50 border-sky-200/90 text-sky-800 dark:bg-sky-500/15 dark:border-sky-500/30 dark:text-sky-300",
    examLevel: "IIT-JEE Main & Advanced",
    negativeMarking: true,
    defaultDailyHours: 5,
    defaultSubject: "Physics",
    vivaTopic: "Mechanics, Calculus & Physical Chemistry",
    vaultChapter: "JEE Rapid Shortcuts & Edge Cases",
    coachSubtitle: "Tuned for JEE Main/Advanced numericals, time-saving tricks & +4/-1 accuracy",
    aiDirective:
      "Student's active goal is IIT-JEE (Main & Advanced). Prioritize deep conceptual intuition, multi-concept numerical problem-solving, dimensional/limiting-case sanity checks, fast elimination shortcuts, and traps common in +4/-1 JEE questions.",
    quickPrompts: [
      {
        label: "JEE Sprint Plan",
        buildPrompt: () =>
          "Create a high-yield daily IIT-JEE practice plan balancing concepts, PYQ numericals, and error analysis for my subjects.",
      },
      {
        label: "5 JEE Numericals",
        buildPrompt: (s) =>
          `Give me 5 JEE Main/Advanced level MCQs in ${s} with fast elimination tricks and answers at the end.`,
      },
      {
        label: "Common JEE Traps",
        buildPrompt: (s) =>
          `Show me the top 5 conceptual traps students lose negative marks on in ${s} for JEE, and how to avoid them.`,
      },
      {
        label: "Shortcut Formulas",
        buildPrompt: (s) =>
          `Give me the highest-leverage JEE shortcut formulas and limiting-case tricks for ${s}.`,
      },
    ],
  },
  {
    id: "NEET",
    title: "NEET UG",
    shortLabel: "NEET",
    subtitle: "Medical Entrance & Biology",
    badge: "NCERT Line-by-Line",
    accentGradient: "from-emerald-500 to-teal-600",
    pillClasses: "bg-emerald-50 border-emerald-200/90 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300",
    examLevel: "NEET UG (NCERT Medical Entrance)",
    negativeMarking: true,
    defaultDailyHours: 5,
    defaultSubject: "Biology",
    vivaTopic: "NCERT Biology & Organic Reactions",
    vaultChapter: "NEET Mnemonics & NCERT Exceptions",
    coachSubtitle: "Tuned for NEET UG speed, NCERT line-by-line mastery & high-yield mnemonics",
    aiDirective:
      "Student's active goal is NEET UG. Stick tightly to NCERT facts, highlight exceptions, assertion-reason logic, Biology/Chemistry mnemonics, and crisp 45-second numerical methods tailored for +4/-1 NEET speed.",
    quickPrompts: [
      {
        label: "NEET Daily Target",
        buildPrompt: () =>
          "Build a focused NEET UG daily study schedule balancing NCERT active recall, PYQs, and quick revision.",
      },
      {
        label: "5 NEET MCQs",
        buildPrompt: (s) =>
          `Give me 5 high-yield NEET UG MCQs (including 1 Assertion-Reason) in ${s} strictly based on NCERT.`,
      },
      {
        label: "NCERT Exceptions",
        buildPrompt: (s) =>
          `List the top NCERT exceptions and memory mnemonics frequently tested in NEET for ${s}.`,
      },
      {
        label: "Rapid Formula Sheet",
        buildPrompt: (s) =>
          `Give me a 1-minute NEET revision sheet of formulas and reactions for ${s}.`,
      },
    ],
  },
  {
    id: "College / B.Tech",
    title: "College / B.Tech",
    shortLabel: "B.Tech",
    subtitle: "University & Core Engineering",
    badge: "Semester & Viva Ready",
    accentGradient: "from-indigo-500 to-violet-600",
    pillClasses: "bg-indigo-50 border-indigo-200/90 text-indigo-800 dark:bg-indigo-500/15 dark:border-indigo-500/30 dark:text-indigo-300",
    examLevel: "University / B.Tech Semester & Lab Viva",
    negativeMarking: false,
    defaultDailyHours: 3,
    defaultSubject: "Core Engineering",
    vivaTopic: "Semester Theory & Lab Viva Defense",
    vaultChapter: "Semester Derivations & Core Equations",
    coachSubtitle: "Tuned for university exams, clean derivations, lab vivas & practical mastery",
    aiDirective:
      "Student's active goal is College / B.Tech university studies. Give rigorous yet intuitive engineering/science explanations, structured long-answer points for mid-sem/end-sem exams, practical applications, and crisp lab-viva answers.",
    quickPrompts: [
      {
        label: "Semester Prep Plan",
        buildPrompt: () =>
          "Build a practical daily study plan for my university subjects covering lectures, assignments, and exam revision.",
      },
      {
        label: "5 Semester Qs",
        buildPrompt: (s) =>
          `Give me 5 university-level practice questions in ${s} with clear conceptual explanations.`,
      },
      {
        label: "Lab Viva Prep",
        buildPrompt: (s) =>
          `Ask me the top 5 viva questions professors love asking in ${s} and give crisp 2-line model answers.`,
      },
      {
        label: "Exam Cheat Sheet",
        buildPrompt: (s) =>
          `Give me the essential theorems, equations, and block-diagram points to revise for ${s} semester exams.`,
      },
    ],
  },
  {
    id: "GATE & PG",
    title: "GATE & PG",
    shortLabel: "GATE & PG",
    subtitle: "Postgraduate & Research Prep",
    badge: "GATE Ranker Mode",
    accentGradient: "from-violet-600 to-fuchsia-600",
    pillClasses: "bg-violet-50 border-violet-200/90 text-violet-800 dark:bg-violet-500/15 dark:border-violet-500/30 dark:text-violet-300",
    examLevel: "GATE / Postgraduate Entrance",
    negativeMarking: true,
    defaultDailyHours: 4,
    defaultSubject: "Core Subject",
    vivaTopic: "GATE Conceptual Depth & NAT Problems",
    vaultChapter: "GATE Standard Results & Theorems",
    coachSubtitle: "Tuned for GATE MSQ/NAT precision, analytical depth & high-weightage PYQs",
    aiDirective:
      "Student's active goal is GATE & Postgraduate Entrance. Focus on first-principles analytical rigor, Numerical Answer Type (NAT) & MSQ reasoning, edge-case boundary conditions, and standard GATE problem-solving methods.",
    quickPrompts: [
      {
        label: "GATE Study Sprint",
        buildPrompt: () =>
          "Design a high-ROI GATE study schedule prioritizing high-weightage topics, PYQs, and formula retention.",
      },
      {
        label: "5 GATE Problems",
        buildPrompt: (s) =>
          `Create 5 GATE-level conceptual & numerical MCQs in ${s} with concise analytical solutions.`,
      },
      {
        label: "High-Weightage Map",
        buildPrompt: (s) =>
          `Break down the highest-weightage GATE sub-topics and common pitfalls in ${s}.`,
      },
      {
        label: "Short Notes & Rules",
        buildPrompt: (s) =>
          `Generate crisp GATE short-notes with standard identities and unit traps for ${s}.`,
      },
    ],
  },
  {
    id: "Govt. & UPSC",
    title: "Govt. & UPSC",
    shortLabel: "UPSC / Govt",
    subtitle: "Civil Services, SSC & Banking",
    badge: "Prelims & Mains Focus",
    accentGradient: "from-rose-500 to-pink-600",
    pillClasses: "bg-rose-50 border-rose-200/90 text-rose-800 dark:bg-rose-500/15 dark:border-rose-500/30 dark:text-rose-300",
    examLevel: "UPSC / SSC / Competitive Govt. Exams",
    negativeMarking: true,
    defaultDailyHours: 5,
    defaultSubject: "General Studies",
    vivaTopic: "Analytical Issues & Interview Prep",
    vaultChapter: "Key Articles, Facts & Frameworks",
    coachSubtitle: "Tuned for Prelims elimination, structured Mains answers & speed accuracy",
    aiDirective:
      "Student's active goal is Govt. & UPSC Competitive Exams. Present answers with structured Intro-Body-Way Forward clarity for Mains, sharp statement-elimination reasoning for Prelims, and crisp factual recall.",
    quickPrompts: [
      {
        label: "Daily Target Plan",
        buildPrompt: () =>
          "Build a disciplined daily study timetable balancing static syllabus, MCQ practice, and structured revision.",
      },
      {
        label: "5 Prelims MCQs",
        buildPrompt: (s) =>
          `Give me 5 multi-statement Prelims-style MCQs on ${s} with elimination tips and explanations.`,
      },
      {
        label: "Mains Answer Frame",
        buildPrompt: (s) =>
          `Give me a crisp Intro-Body-Conclusion answer framework for an important topic in ${s}.`,
      },
      {
        label: "Fact & Mnemonic Sheet",
        buildPrompt: (s) =>
          `Create a rapid recall sheet of high-frequency facts and memory tricks for ${s}.`,
      },
    ],
  },
];

export function getStudyGoalConfig(goalId?: string | null): StudyGoalConfig {
  if (!goalId) return STUDY_GOALS[0];
  const exact = STUDY_GOALS.find((g) => g.id.toLowerCase() === goalId.trim().toLowerCase());
  if (exact) return exact;

  const q = goalId.toLowerCase();
  if (q.includes("jee")) return STUDY_GOALS[1];
  if (q.includes("neet") || q.includes("med")) return STUDY_GOALS[2];
  if (q.includes("college") || q.includes("b.tech") || q.includes("btech") || q.includes("univ")) {
    return STUDY_GOALS[3];
  }
  if (q.includes("gate") || q.includes("pg") || q.includes("cat")) return STUDY_GOALS[4];
  if (q.includes("upsc") || q.includes("govt") || q.includes("ssc") || q.includes("bank")) {
    return STUDY_GOALS[5];
  }
  return STUDY_GOALS[0];
}
