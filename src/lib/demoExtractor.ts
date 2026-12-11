import type { AiCheckResult, ExtractedTaskDraft, TaskType } from '../types/models';

/**
 * Local deterministic parser used ONLY in DEMO mode when Firebase/Gemini server
 * auth is not configured. Live Firebase sessions always invoke /api/extract.
 */
export function demoExtractTask(rawText: string, now: Date = new Date()): ExtractedTaskDraft {
  const lower = rawText.toLowerCase();

  let type: TaskType = 'assignment';
  if (/(exam|test|viva|quiz|internal|cia)/.test(lower)) type = 'exam';
  else if (/(hackathon|sih|ctf|buildathon)/.test(lower)) type = 'hackathon';
  else if (/(project|mini project|review|demo)/.test(lower)) type = 'project';
  else if (/(bring|drafter|record|id card|calculator|uniform|kondu)/.test(lower)) type = 'bring';
  else if (/(event|symposium|workshop|seminar|cultural)/.test(lower)) type = 'event';
  else if (/(homework|hw|sum|problems|exercise)/.test(lower)) type = 'homework';

  const subjectMap: Array<[RegExp, string]> = [
    [/\b(os|operating system)\b/i, 'Operating Systems'],
    [/\b(cn|network|networks)\b/i, 'Computer Networks'],
    [/\b(dbms|database|sql)\b/i, 'DBMS'],
    [/\b(dsa|data structure|algo)\b/i, 'Data Structures'],
    [/\b(math|maths|discrete|calculus|probability)\b/i, 'Mathematics'],
    [/\b(ml|ai|machine learning)\b/i, 'AI & ML'],
    [/\b(graphics|eg|cad)\b/i, 'Engineering Graphics'],
    [/\b(java|python|c\+\+|oop)\b/i, 'Programming'],
  ];

  let subject = 'General Studies';
  for (const [pattern, name] of subjectMap) {
    if (pattern.test(rawText)) {
      subject = name;
      break;
    }
  }

  const target = new Date(now.getTime());
  if (/(naalaiku|nale|naaliku|tomorrow|tmrw)/.test(lower)) {
    target.setDate(target.getDate() + 1);
    target.setHours(17, 0, 0, 0);
  } else if (/(inniku|today|tonight)/.test(lower)) {
    target.setHours(Math.min(23, now.getHours() + 2), 30, 0, 0);
  } else if (/(monday|mon)/.test(lower)) {
    target.setDate(target.getDate() + ((1 + 7 - target.getDay()) % 7 || 7));
    target.setHours(10, 0, 0, 0);
  } else if (/(friday|fri)/.test(lower)) {
    target.setDate(target.getDate() + ((5 + 7 - target.getDay()) % 7 || 7));
    target.setHours(17, 0, 0, 0);
  } else {
    target.setDate(target.getDate() + 2);
    target.setHours(17, 0, 0, 0);
  }

  if (/(kalaila|morning|am)/.test(lower)) {
    target.setHours(9, 30, 0, 0);
  } else if (/(sayangalam|evening|pm)/.test(lower)) {
    target.setHours(17, 0, 0, 0);
  }

  const cleanTitle = rawText
    .replace(/^(machi|da|pa|bro|guys)[,\s]*/i, '')
    .trim()
    .slice(0, 72);

  return {
    title: cleanTitle || `${subject} ${type}`,
    type,
    subject,
    dueAt: target.toISOString(),
    effortHours: type === 'exam' || type === 'project' ? 3 : type === 'bring' ? 0.5 : 2,
  };
}

/** Deterministic relevance check preview used ONLY in DEMO mode. */
export function demoCheckProof(fileName: string, mimeType: string, taskTitle: string): AiCheckResult {
  const lower = fileName.toLowerCase();
  if (lower.includes('blur') || lower.includes('selfie') || lower.includes('meme')) {
    return {
      relevant: false,
      confidence: 0.35,
      reason: `DEMO check: "${fileName}" does not clearly match "${taskTitle}". Flagged for captain/teacher review.`,
    };
  }
  return {
    relevant: true,
    confidence: mimeType === 'application/pdf' ? 0.88 : 0.84,
    reason: `DEMO basic relevance check: ${mimeType === 'application/pdf' ? 'PDF document' : 'Image'} appears related to "${taskTitle}".`,
  };
}
