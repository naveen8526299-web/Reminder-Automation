import { describe, expect, it, vi } from 'vitest';
import { createProofHandler } from '../proof';

describe('/api/proof handler', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const handler = createProofHandler({
      verifyToken: vi.fn().mockRejectedValue(new Error('Unauthorized')),
      checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 }),
      callGemini: vi.fn(),
    });

    const req = new Request('http://localhost/api/proof', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        taskTitle: 'OS Lab',
        fileBase64: 'ZmFrZQ==',
        mimeType: 'image/jpeg',
      }),
    });
    const res = await handler(req);
    expect(res.status).toBe(401);
  });

  it('rejects unsupported mime types with 400', async () => {
    const handler = createProofHandler({
      verifyToken: vi.fn().mockResolvedValue({ uid: 'u1' }),
      checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 }),
      callGemini: vi.fn(),
    });

    const req = new Request('http://localhost/api/proof', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok' },
      body: JSON.stringify({
        taskTitle: 'OS Lab',
        fileBase64: 'ZmFrZQ==',
        mimeType: 'application/x-msdownload',
      }),
    });
    const res = await handler(req);
    expect(res.status).toBe(400);
  });

  it('routes low-confidence or irrelevant proof to needs_review', async () => {
    const handler = createProofHandler({
      verifyToken: vi.fn().mockResolvedValue({ uid: 'u1' }),
      checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 }),
      callGemini: vi.fn().mockResolvedValue(
        JSON.stringify({
          relevant: true,
          confidence: 0.42,
          reason: 'Blurry photo, hard to verify subject header.',
        }),
      ),
    });

    const req = new Request('http://localhost/api/proof', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok' },
      body: JSON.stringify({
        taskTitle: 'OS Lab Record',
        taskSubject: 'Operating Systems',
        fileBase64: 'ZmFrZQ==',
        mimeType: 'image/jpeg',
      }),
    });

    const res = await handler(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.aiCheck.confidence).toBeCloseTo(0.42);
    expect(data.recommendedStatus).toBe('needs_review');
  });

  it('marks high-confidence relevant proof as submitted', async () => {
    const handler = createProofHandler({
      verifyToken: vi.fn().mockResolvedValue({ uid: 'u1' }),
      checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 }),
      callGemini: vi.fn().mockResolvedValue(
        JSON.stringify({
          relevant: true,
          confidence: 0.91,
          reason: 'Shows Operating Systems semaphore code and output.',
        }),
      ),
    });

    const req = new Request('http://localhost/api/proof', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok' },
      body: JSON.stringify({
        taskTitle: 'OS Lab Record',
        taskSubject: 'Operating Systems',
        fileBase64: 'ZmFrZQ==',
        mimeType: 'application/pdf',
      }),
    });

    const res = await handler(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.recommendedStatus).toBe('submitted');
  });
});
