import { describe, expect, it } from 'vitest';
import {
  ExtractedTaskSchema,
  ProofCheckSchema,
  parseJsonFromModel,
} from '../../../api/_lib/schemas';

describe('AI JSON output validation with zod', () => {
  it('validates valid extracted task JSON', () => {
    const parsed = ExtractedTaskSchema.parse({
      title: 'Networks Assignment 3',
      type: 'assignment',
      subject: 'Computer Networks',
      dueAt: '2026-12-13T17:00:00+05:30',
      effortHours: 2.5,
    });
    expect(parsed.title).toBe('Networks Assignment 3');
    expect(parsed.type).toBe('assignment');
    expect(parsed.effortHours).toBe(2.5);
  });

  it('rejects malformed or out-of-range task extraction fields', () => {
    expect(() =>
      ExtractedTaskSchema.parse({
        title: '',
        type: 'unknown-type',
        subject: 'Math',
        dueAt: 'tomorrow',
        effortHours: -2,
      }),
    ).toThrow();
  });

  it('strips markdown code fences before parsing model JSON', () => {
    const raw = '```json\n{"relevant":true,"confidence":0.86,"reason":"Shows completed DBMS ER diagram"}\n```';
    const obj = parseJsonFromModel(raw);
    const validated = ProofCheckSchema.parse(obj);
    expect(validated.relevant).toBe(true);
    expect(validated.confidence).toBeCloseTo(0.86);
  });

  it('rejects confidence outside [0, 1]', () => {
    expect(() =>
      ProofCheckSchema.parse({
        relevant: true,
        confidence: 1.5,
        reason: 'Too high',
      }),
    ).toThrow();
  });
});
