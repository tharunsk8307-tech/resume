import { GoogleGenAI } from '@google/genai';

export const GEMINI_MODEL = 'gemini-helium';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

export async function generateText(params: {
  prompt: string;
  systemInstruction?: string;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<string> {
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: params.prompt,
    system_instruction: params.systemInstruction,
    generation_config: params.thinkingLevel
      ? { thinking_level: params.thinkingLevel }
      : undefined,
    store: false,
  });
  return interaction.output_text?.trim() ?? '';
}

export async function generateJson<T>(params: {
  prompt: string;
  systemInstruction: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<T> {
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: params.prompt,
    system_instruction: params.systemInstruction,
    generation_config: params.thinkingLevel
      ? { thinking_level: params.thinkingLevel }
      : undefined,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: params.schema,
    },
    store: false,
  });
  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI model returned an empty structured response.');
  }
  return JSON.parse(text) as T;
}
