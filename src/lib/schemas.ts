import { z } from 'zod';

export const TaskTypeSchema = z.enum([
  'homework',
  'assignment',
  'exam',
  'project',
  'event',
  'hackathon',
  'bring',
]);

/** Strict schema for AI-extracted task JSON returned by /api/extract. */
export const ExtractedTaskSchema = z.object({
  title: z.string().trim().min(2).max(140),
  type: TaskTypeSchema,
  subject: z.string().trim().min(1).max(80),
  dueAt: z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'dueAt must be a valid ISO-8601 date string',
  }),
  effortHours: z.number().min(0.25).max(100),
});

export type ExtractedTaskPayload = z.infer<typeof ExtractedTaskSchema>;

/** Strict schema for AI proof relevance check returned by /api/proof. */
export const ProofCheckSchema = z.object({
  relevant: z.boolean(),
  confidence: z.number().min(0).max(1),
  reason: z.string().trim().min(2).max(300),
});

export type ProofCheckPayload = z.infer<typeof ProofCheckSchema>;

/** Strips optional Markdown code fences and parses a JSON string from model output. */
export function parseJsonFromModel(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}
