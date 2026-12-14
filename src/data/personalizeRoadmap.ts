import { SkillScore, TopicItem } from '@/types/assessment';

/**
 * Turns assessment results into a personalised roadmap (deterministic rules, no LLM).
 *  - Topics whose linked skills scored >= 75% are marked completed ("skipped").
 *  - Topics whose linked skills scored < 60% get a "Priority" reason.
 *  - The first topic that is not completed becomes the current topic.
 * The AI analysis (Gemini) then EXPLAINS this plan; rules decide it so it stays predictable.
 */
const DS_MAP: Record<string, string[]> = {
  Python: ['ds-1', 'ds-2'],
  'Core Logic': ['ds-1'],
  'Excel & Spreadsheets': ['ds-2'],
  'Data Visualization': ['ds-2'],
  'Business Analytics': ['ds-2'],
  SQL: ['ds-3'],
  'Data Preprocessing': ['ds-4'],
  Statistics: ['ds-5', 'ds-6'],
  'Machine Learning': ['ds-7', 'ds-8', 'ds-9'],
  'ML Algorithms': ['ds-8', 'ds-9'],
  'Model Evaluation': ['ds-10'],
  'ML Deployment': ['ds-12'],
  'Model Serving': ['ds-12'],
};

const AI_MAP: Record<string, string[]> = {
  Python: ['ai-1'],
  'Core Logic': ['ai-1'],
  'Software Concepts': ['ai-1'],
  'Development Tools': ['ai-1'],
  'AI APIs & Systems': ['ai-2'],
  'LLM Fundamentals': ['ai-3'],
  'Prompt Engineering': ['ai-3'],
  'Vector Databases': ['ai-4'],
  'RAG Systems': ['ai-5'],
  'AI Agents': ['ai-6'],
  'Model Serving': ['ai-7'],
  'ML Deployment': ['ai-7'],
  'Cloud & Systems': ['ai-7'],
};

export interface PersonalizedRoadmap {
  roadmap: TopicItem[];
  startTopicId: string;
  skippedTitles: string[];
  priorityTitles: string[];
}

export function personalizeRoadmap(base: TopicItem[], skillScores: SkillScore[]): PersonalizedRoadmap {
  const first = base[0]?.id ?? '';
  const map = first.startsWith('ai-') ? AI_MAP : first.startsWith('ds-') ? DS_MAP : null;
  if (!map || base.length === 0) {
    const cur = base.find((t) => t.status === 'current') ?? base[0];
    return { roadmap: base, startTopicId: cur?.id ?? '', skippedTitles: [], priorityTitles: [] };
  }

  // topicId -> list of (skill, percentage)
  const linked: Record<string, { skill: string; pct: number }[]> = {};
  skillScores.forEach((s) => {
    (map[s.skill] ?? []).forEach((tid) => {
      (linked[tid] = linked[tid] ?? []).push({ skill: s.skill, pct: s.percentage });
    });
  });

  const skippedTitles: string[] = [];
  const priorityTitles: string[] = [];

  let roadmap: TopicItem[] = base.map((t) => {
    const links = linked[t.id];
    const reset: TopicItem = { ...t, status: 'upcoming', progressPercent: 0, adaptiveReason: undefined };
    if (!links) return reset;
    const avg = Math.round(links.reduce((a, b) => a + b.pct, 0) / links.length);
    const names = Array.from(new Set(links.map((l) => l.skill))).join(', ');
    if (avg >= 75) {
      skippedTitles.push(t.title);
      return {
        ...reset,
        status: 'completed',
        progressPercent: 100,
        adaptiveReason: `Skipped: you scored ${avg}% in ${names} on your assessment.`,
      };
    }
    if (avg < 60) {
      priorityTitles.push(t.title);
      return { ...reset, adaptiveReason: `Priority: you scored ${avg}% in ${names} on your assessment.` };
    }
    return { ...reset, adaptiveReason: `Practice recommended: you scored ${avg}% in ${names}.` };
  });

  let startIdx = roadmap.findIndex((t) => t.status !== 'completed');
  if (startIdx === -1) startIdx = roadmap.length - 1; // everything mastered: restart from the capstone
  roadmap = roadmap.map((t, i) =>
    i === startIdx
      ? {
          ...t,
          status: 'current' as const,
          progressPercent: 0,
          adaptiveReason: t.adaptiveReason?.startsWith('Priority')
            ? `Starting here. ${t.adaptiveReason}`
            : 'Starting here: the first topic that your assessment did not already cover.',
        }
      : t
  );

  return { roadmap, startTopicId: roadmap[startIdx].id, skippedTitles, priorityTitles };
}
