import { env, type LlmProvider } from '../config/env';
import { ServiceUnavailable } from '../lib/errors';

export interface LlmPrompt {
  system: string;
  user: string;
}

const DEFAULT_MODELS: Record<Exclude<LlmProvider, 'heuristic'>, string> = {
  anthropic: 'claude-sonnet-4-6',
  openai: 'gpt-4o-mini',
  groq: 'llama-3.3-70b-versatile',
  gemini: 'gemini-1.5-flash',
  openrouter: 'openai/gpt-4o-mini',
};

const TIMEOUT_MS = 30_000;
const MAX_TOKENS = 2048;

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      throw ServiceUnavailable(`LLM provider returned ${res.status}`, text.slice(0, 500));
    }
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

/** The configured model, or a sensible per-provider default. */
export function resolveModel(provider: Exclude<LlmProvider, 'heuristic'>): string {
  return env.llm.model || DEFAULT_MODELS[provider];
}

/** Returns the raw text completion (expected to be a JSON object string). */
export async function callProvider(
  provider: Exclude<LlmProvider, 'heuristic'>,
  prompt: LlmPrompt,
  model: string,
): Promise<string> {
  switch (provider) {
    case 'anthropic':
      return anthropic(prompt, model);
    case 'openai':
      return openaiCompatible('https://api.openai.com/v1/chat/completions', env.llm.openaiKey, prompt, model);
    case 'groq':
      return openaiCompatible('https://api.groq.com/openai/v1/chat/completions', env.llm.groqKey, prompt, model);
    case 'openrouter':
      return openaiCompatible(
        'https://openrouter.ai/api/v1/chat/completions',
        env.llm.openrouterKey,
        prompt,
        model,
      );
    case 'gemini':
      return gemini(prompt, model);
  }
}

async function anthropic(prompt: LlmPrompt, model: string): Promise<string> {
  const data = await postJson(
    'https://api.anthropic.com/v1/messages',
    { 'x-api-key': env.llm.anthropicKey, 'anthropic-version': '2023-06-01' },
    {
      model,
      max_tokens: MAX_TOKENS,
      system: prompt.system,
      messages: [{ role: 'user', content: prompt.user }],
    },
  );
  return data?.content?.[0]?.text ?? '';
}

async function openaiCompatible(
  url: string,
  apiKey: string,
  prompt: LlmPrompt,
  model: string,
): Promise<string> {
  const data = await postJson(
    url,
    { authorization: `Bearer ${apiKey}` },
    {
      model,
      messages: [
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user },
      ],
      temperature: 0.2,
      response_format: { type: 'json_object' },
    },
  );
  return data?.choices?.[0]?.message?.content ?? '';
}

async function gemini(prompt: LlmPrompt, model: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(env.llm.geminiKey)}`;
  const data = await postJson(
    url,
    {},
    {
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    },
  );
  return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

/** Whether the configured provider has the credentials it needs. */
export function hasCredentials(provider: LlmProvider): boolean {
  switch (provider) {
    case 'anthropic':
      return !!env.llm.anthropicKey;
    case 'openai':
      return !!env.llm.openaiKey;
    case 'groq':
      return !!env.llm.groqKey;
    case 'gemini':
      return !!env.llm.geminiKey;
    case 'openrouter':
      return !!env.llm.openrouterKey;
    case 'heuristic':
      return true;
  }
}
