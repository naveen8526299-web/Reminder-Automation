import { GoogleGenAI } from '@google/genai';

type SupportedImageMime =
  | 'image/png'
  | 'image/jpeg'
  | 'image/webp'
  | 'image/heic'
  | 'image/heif'
  | 'image/gif'
  | 'image/bmp'
  | 'image/tiff';

type GeminiTextContent = { type: 'text'; text: string };
type GeminiImageContent = { type: 'image'; data: string; mime_type: SupportedImageMime };
type GeminiDocumentContent = { type: 'document'; data: string; mime_type: 'application/pdf' };

const ALLOWED_IMAGE_MIMES = new Set<SupportedImageMime>([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/gif',
  'image/bmp',
  'image/tiff',
]);

export interface GeminiCallInput {
  systemInstruction: string;
  userPrompt: string;
  media?: {
    dataBase64: string;
    mimeType: string;
  };
  responseSchema?: Record<string, unknown>;
}

function getModelName(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
}

function normalizeImageMime(mimeType: string): SupportedImageMime {
  const lower = mimeType.toLowerCase();
  if (lower === 'image/jpg') return 'image/jpeg';
  if (ALLOWED_IMAGE_MIMES.has(lower as SupportedImageMime)) {
    return lower as SupportedImageMime;
  }
  return 'image/jpeg';
}

/**
 * Calls the Gemini Interactions API using the server-only GEMINI_API_KEY.
 * Returns the raw text output from the model.
 */
export async function callGeminiJson(input: GeminiCallInput): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment');
  }

  const client = new GoogleGenAI({ apiKey });
  const model = getModelName();

  const contentParts: Array<GeminiTextContent | GeminiImageContent | GeminiDocumentContent> = [
    { type: 'text', text: input.userPrompt },
  ];

  if (input.media) {
    if (input.media.mimeType === 'application/pdf') {
      contentParts.push({
        type: 'document',
        data: input.media.dataBase64,
        mime_type: 'application/pdf',
      });
    } else {
      contentParts.push({
        type: 'image',
        data: input.media.dataBase64,
        mime_type: normalizeImageMime(input.media.mimeType),
      });
    }
  }

  const interaction = await client.interactions.create({
    model,
    system_instruction: input.systemInstruction,
    input: contentParts,
    response_format: input.responseSchema,
    response_mime_type: 'application/json',
    store: false,
  });

  const textChunks = (interaction.outputs ?? [])
    .filter(
      (item): item is { type: 'text'; text: string } =>
        item.type === 'text' && typeof (item as { text?: unknown }).text === 'string',
    )
    .map((item) => item.text);

  const combined = textChunks.join('\n').trim();
  if (!combined) {
    throw new Error('Gemini returned an empty response');
  }
  return combined;
}
