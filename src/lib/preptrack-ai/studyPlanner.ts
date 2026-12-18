import type { ChatMessage } from "../chatService.ts";
import { coreMetadata } from "./metadata.generated.ts";

/** Local, deterministic planner. It uses only information explicitly stated in this chat. */
const PLAN_HEADER = "**Your placement study routine**";
const PLANNING_WORDS = /\b(routines?|timetables?|time tables?|study plans?|study schedules?|daily plans?|daily schedules?|revision plans?|revision schedules?|prep(?:aration)? plans?|roadmaps?)\b/i;
const STANDALONE_SCHEDULE = /\b(?:make|create|build|prepare|give|suggest|design|plan|set up)\b.*\b(?:schedule|routine|timetable|roadmap)\b/i;
const NON_STUDY = /\b(?:workout|gym|exercise|fitness|diet|skincare|skin care|hair care|medication|medicine|sleep schedule|cpu scheduling|process scheduling|round robin|cron job|appointment|travel itinerary)\b/i;
const SUBJECTS = [
  { id: "dsa", name: "DSA and coding", regex: /\b(?:dsa|data structures?|algorithms?|coding|programming)\b/i, activity: "Solve 1–2 relevant problems, trace edge cases, and review complexity." },
  { id: "python", name: "Python", regex: /\bpython\b/i, activity: "Revise a topic such as strings, lists or dictionaries, then solve a timed exercise." },
  { id: "java", name: "Java", regex: /\bjava\b/i, activity: "Revise Java syntax, collections or OOP, then code and test a problem." },
  { id: "cpp", name: "C++", regex: /\bc\+\+|\bcpp\b/i, activity: "Practice STL, loops and arrays; run a problem with boundary tests." },
  { id: "sql", name: "SQL and databases", regex: /\b(?:sql|dbms|databases?|joins?)\b/i, activity: "Write and check queries on filtering, joins and aggregation." },
  { id: "aptitude", name: "Aptitude and reasoning", regex: /\b(?:aptitude|reasoning|quants?|quantitative)\b/i, activity: "Solve a small timed set; log mistakes and shortcuts." },
  { id: "technical", name: "CS fundamentals", regex: /\b(?:cs fundamentals|core cs|operating systems?|os|computer networks?|cn|oop|technical fundamentals)\b/i, activity: "Revise one core concept and explain it with an example aloud." },
  { id: "communication", name: "Communication and interviews", regex: /\b(?:english|communication|hr|interviews?|spoken|speaking|verbal)\b/i, activity: "Record a short spoken answer and practice one interview question." },
  { id: "web", name: "Web development", regex: /\b(?:web development|full stack|frontend|backend|react|javascript|node\.js)\b/i, activity: "Build or revise a small feature and explain your implementation." },
  { id: "resume", name: "Resume and projects", regex: /\b(?:resume|cv|projects?|portfolio)\b/i, activity: "Improve one project explanation or truthful resume bullet." },
] as const;

type Subject = typeof SUBJECTS[number];
type SubjectId = Subject["id"];
type Plan = { minutes: number; days: number; focus: SubjectId[]; company?: string; explicitTime: boolean; capped: boolean };

const DEFAULT_FOCUS: SubjectId[] = ["dsa", "sql", "aptitude", "communication", "technical"];
const COMPANIES: Array<[RegExp, string]> = [
  [/\b(?:cognizant|genc|cts)\b/i, "Cognizant"],
  [/\b(?:tcs|nqt)\b/i, "TCS"], [/\bcapgemini\b/i, "Capgemini"],
  [/\binfosys\b/i, "Infosys"], [/\bibm\b/i, "IBM"],
  [/\baccenture\b/i, "Accenture"], [/\bwipro\b/i, "Wipro"],
  [/\bdeltax\b/i, "DeltaX"], [/\bamazon\b/i, "Amazon"],
];
const NUMBER_WORDS: Record<string, number> = { half: 0.5, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const AMOUNT = "(\\d+(?:\\.\\d+)?|half|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const TIME = new RegExp(AMOUNT + "\\s*[- ]?\\s*(hours?|hrs?|h|minutes?|mins?|m)\\b", "i");
const PERIOD = new RegExp(AMOUNT + "\\s*[- ]?\\s*(days?|weeks?|months?)\\b(?!\\s*(?:per|each|a)\\s*(?:day|week))", "i");

function numeric(value: string): number {
  return NUMBER_WORDS[value.toLowerCase()] ?? Number(value);
}

function parseTime(text: string): number | null {
  // Handles e.g. "2 hours 30 minutes", "90 mins", "two hours", "1.5hrs".
  const match = text.match(TIME);
  if (!match) return null;
  const amount = numeric(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  let minutes = amount * (/^h/i.test(match[2]) ? 60 : 1);
  const tail = text.slice((match.index || 0) + match[0].length);
  const extra = tail.match(/^\s*(?:and\s+)?(\d{1,2})\s*(?:minutes?|mins?|m)\b/i);
  if (/^h/i.test(match[2]) && extra) minutes += Number(extra[1]);
  if (/\b(?:per week|each week|a week|weekly)\b/i.test(tail)) minutes /= 7;
  return Math.round(minutes);
}

function parseDays(text: string): number | null {
  if (/\b(?:tomorrow|today|one day|next day)\b/i.test(text)) return 1;
  const match = text.match(PERIOD);
  if (match) {
    const amount = numeric(match[1]);
    const multiplier = /^week/i.test(match[2]) ? 7 : /^month/i.test(match[2]) ? 30 : 1;
    if (Number.isFinite(amount) && amount > 0) return Math.min(90, Math.max(1, Math.round(amount * multiplier)));
  }
  if (/\b(?:next|this|one|a)\s+week\b/i.test(text)) return 7;
  if (/\b(?:next|this|one|a)\s+month\b/i.test(text)) return 30;
  return null;
}

function subjectIds(text: string): SubjectId[] {
  return SUBJECTS.filter(subject => subject.regex.test(text)).map(subject => subject.id);
}

function isPlanning(text: string): boolean {
  if (NON_STUDY.test(text) || /\b(?:subroutine|coroutine|interrupt service routine|function routine|database routine)\b/i.test(text)) return false;
  // Avoid replacing a conceptual lesson about an algorithmic schedule.
  if (/^(?:explain|define|what is|what are|difference between)\b/i.test(text.trim()) && !/\bstudy\b/i.test(text)) return false;
  return PLANNING_WORDS.test(text) || STANDALONE_SCHEDULE.test(text)
    || /\b(?:help me plan|plan my day|organize my study time|how should i divide my study time)\b/i.test(text);
}

function isAdjustment(text: string): boolean {
  if (NON_STUDY.test(text) || text.length > 400) return false;
  const clean = text.trim();
  if (/^(?:explain|define|what is|what are|solve|write code|how does|why is)\b/i.test(clean) || /\b(?:vs\.?|versus|difference between|syntax|example|complexity)\b/i.test(clean)) return false;
  const hasTime = TIME.test(clean);
  const hasDays = parseDays(clean) !== null;
  const hasSubject = subjectIds(clean).length > 0;
  const hasCompany = COMPANIES.some(([pattern]) => pattern.test(clean));
  const hasSetting = hasTime || hasDays || hasSubject || hasCompany;
  const focusOnly = clean.split(/\s*(?:,|\band\b|\/|\+)\s*/i)
    .every(part => /^(?:dsa|coding|python|java|cpp|sql|dbms|aptitude|reasoning|english|communication|hr|interviews?|os|oop|cn|cs fundamentals|web development|react|javascript|resume|projects?)$/i.test(part.trim()));
  return hasSetting && (/^(?:only|just|focus on|change|make it|adjust|update|add|include|remove|exclude|instead|switch to|i (?:have|can study|can spend|prefer)|my (?:exam|interview|target))\b/i.test(clean)
    || (hasTime && clean.split(/\s+/).length <= 12)
    || (hasDays && clean.split(/\s+/).length <= 6)
    || (hasSubject && focusOnly)
    || (hasCompany && clean.split(/\s+/).length <= 4));
}

function applyPrompt(plan: Plan, text: string): Plan {
  const next = { ...plan, focus: [...plan.focus] };
  const minutes = parseTime(text);
  if (minutes !== null) {
    next.explicitTime = true;
    next.capped = minutes > 480 || minutes < 10;
    next.minutes = Math.min(480, Math.max(10, minutes));
  }
  const days = parseDays(text);
  if (days !== null) next.days = days;
  const company = COMPANIES.find(([pattern]) => pattern.test(text))?.[1];
  if (company) next.company = company;
  const ids = subjectIds(text);
  if (ids.length) {
    if (/\b(?:remove|exclude|without|no)\b/i.test(text)) {
      const remaining = next.focus.filter(id => !ids.includes(id));
      next.focus = remaining.length ? remaining : ["dsa"];
    } else if (/\b(?:add|include|also)\b/i.test(text)) {
      next.focus = [...new Set([...next.focus, ...ids])];
    } else {
      next.focus = ids;
    }
  }
  return next;
}

function minutesLabel(value: number): string {
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return `${hours} ${hours === 1 ? "hour" : "hours"}${rest ? ` ${rest} min` : ""}`;
}

function renderPlan(plan: Plan): string {
  const short = plan.minutes < 60;
  const maxTopics = short ? 2 : plan.minutes < 120 ? 3 : 5;
  const selected = plan.focus.slice(0, maxTopics);
  const omitted = plan.focus.slice(maxTopics);
  const quantum = plan.minutes >= 30 && plan.minutes % 5 === 0 ? 5 : 1;
  const review = Math.max(2, quantum * Math.max(1, Math.round(plan.minutes * 0.1 / quantum)));
  const study = plan.minutes - review;
  const weights = selected.map((_, i) => i === 0 && selected.length > 1 ? 1.4 : 1);
  const sum = weights.reduce((a, b) => a + b, 0);
  const times = weights.map(weight => quantum * Math.floor(study * weight / sum / quantum));
  let remaining = study - times.reduce((a, b) => a + b, 0);
  for (let i = 0; remaining > 0; i = (i + 1) % times.length) {
    const increment = Math.min(quantum, remaining);
    times[i] += increment;
    remaining -= increment;
  }
  const rows = selected.map((id, i) => {
    const subject = SUBJECTS.find(item => item.id === id)!;
    return `- **${minutesLabel(times[i])} — ${subject.name}:** ${subject.activity}`;
  });
  const intro = plan.explicitTime
    ? `Here is a routine using ${minutesLabel(plan.minutes)} of study time per day.`
    : "Since you haven't told me how much free time you have, I'll start with a flexible 3-hour study routine.";
  const target = plan.company ? ` Focus: ${plan.company} preparation.` : "";
  const cap = plan.capped ? "\n\nI adjusted the requested study time to a practical 10-minute–8-hour range; you can choose a shorter or longer schedule outside this planner." : "";
  const timeline = plan.days === 1
    ? "**One-day plan:** Focus on familiar topics, one short practice set, and error revision rather than trying to learn everything."
    : plan.days >= 14
      ? `**${plan.days}-day approach:** Days 1–7 — diagnostic, fundamentals and easy exercises. Days 8–${plan.days - 3} — targeted practice, increase difficulty, and review errors. Final 3 days — timed practice, revise weak topics and review.`
      : "**" + plan.days + "-day approach:** Day 1 — diagnostic and basics. " +
        (plan.days > 2 ? "Days 2–" + (plan.days - 1) + " — targeted practice and revision. " : "") +
        "Day " + plan.days + " — timed mock and review.";
  return [
    PLAN_HEADER, intro + target + cap, "**Daily study blocks**", ...rows,
    `- **${minutesLabel(review)} — Revision:** Review mistakes, note weak areas, and choose tomorrow's tasks.`,
    omitted.length ? "Rotate the remaining subjects into later days: " + omitted.map(id => SUBJECTS.find(s => s.id === id)!.name).join(", ") + "." : "",
    timeline,
    "Take short breaks between study blocks and adjust this around college, meals and rest. Breaks are not included in the study total.",
    plan.company ? "Confirm the actual company assessment topics and rules in your official invitation." : "",
    "**Want me to customize it?** Reply with your available time and focus, e.g. “2 hours daily, Python and SQL” or “Cognizant in 7 days”.",
  ].filter(Boolean).join("\n\n");
}

/** Context is limited to the consecutive local study-planning exchange.
 * Never use account data, stored progress, or a cloud transcript. */
export function studyPlanReply(messages: ChatMessage[]): string | null {
  const last = messages.at(-1);
  if (!last || last.role !== "user" || last.content.length > 1000 || NON_STUDY.test(last.content)) return null;
  const previous = messages.at(-2);
  const followsPlan = previous?.role === "assistant" && previous.content.startsWith(PLAN_HEADER);
  if (!isPlanning(last.content) && !(followsPlan && isAdjustment(last.content))) return null;
  let plan: Plan = { minutes: 180, days: 7, focus: [...DEFAULT_FOCUS], explicitTime: false, capped: false };
  // Reconstruct only the uninterrupted planning exchange (bounded to 12 previous turns).
  const history: string[] = [];
  for (let i = messages.length - 2; i >= 1 && history.length < 12; i -= 2) {
    if (messages[i]?.role !== "assistant" || !messages[i].content.startsWith(PLAN_HEADER)
        || messages[i - 1]?.role !== "user") break;
    history.unshift(messages[i - 1].content);
  }
  for (const prompt of history) plan = applyPrompt(plan, prompt);
  plan = applyPrompt(plan, last.content);
  return renderPlan(plan);
}

export function smallTalkReply(text: string): string | null {
  const normalized = text.trim().toLowerCase().replace(/[.!?]+$/, "");
  if (/^(?:hi|hello|hey|good morning|good evening|good afternoon|hi there|hello there)$/.test(normalized)) {
    return "Hi! I'm PrepTrack Core, your local placement-preparation assistant. Ask me about coding, SQL, aptitude, interview concepts, or say **make a routine for me** to create a study plan.";
  }
  if (/^(?:show topics|list topics|what topics (?:do you cover|can you answer)|what can i ask|show (?:me )?(?:your )?knowledge)$/.test(normalized)) {
    return `**PrepTrack Core — ${coreMetadata.topicCount} placement topics**\n\n- **Coding & DSA:** arrays, search, sorting, hashing, graphs, trees, heaps, dynamic programming, and common coding patterns.\n- **Python / Java / C++:** syntax, collections, functions, OOP, exceptions and language-specific concepts.\n- **SQL and DBMS:** joins, filters, aggregation, subqueries, window functions, transactions, normalization and indexes.\n- **CS & web:** OS, networks, JavaScript, React, APIs, security basics, cloud, Docker and Git.\n- **Aptitude:** percentage, time and work, ratios, probability, series, data interpretation and more.\n- **Placement prep:** company practice plans, HR, interviews, resumes and customizable daily study routines.\n\nTry “sum of all even numbers in an array”, “SQL window functions”, “Python generators”, or “make a routine for me”. Core retrieves curated answers; it is not a generative LLM.`;
  }
  if (/^(?:who are you|what can you do|how can you help me|what can you help me with|what is your name)$/.test(normalized)) {
    return "I'm **PrepTrack Core**, your local placement assistant. I answer curated technical and placement questions and create study routines based on your available time and goals. I am not a generative language model and don't access your personal progress automatically.";
  }
  if (/^(?:thanks|thank you|thanks a lot|thank you so much|thx)$/.test(normalized)) return "You're welcome! Keep practicing. Ask another placement question or request a study routine whenever you're ready.";
  return null;
}
