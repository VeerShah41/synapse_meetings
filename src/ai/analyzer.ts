import { env } from '../config/env';
import { logger } from '../lib/logger';
import type { AnalysisResult, TranscriptSegment } from '../types/domain';
import { groundAnalysis } from './grounding';
import { heuristicAnalyze } from './heuristic';
import { buildAnalysisPrompt } from './prompt';
import { callProvider, hasCredentials, resolveModel } from './providers';

export interface AnalyzeOutput {
  analysis: AnalysisResult;
  provider: string;
  model: string | null;
}

/**
 * Analyze a transcript into grounded, cited insights.
 *
 * Engine selection:
 *   - LLM_PROVIDER=heuristic (default) → deterministic grounded extraction.
 *   - A real provider WITH credentials → call it, then re-ground in code.
 *   - A real provider WITHOUT credentials, or any LLM failure → fall back to
 *     the heuristic engine so the endpoint never hard-fails.
 *
 * Whatever the engine, the output is passed through groundAnalysis() so the
 * citation/grounding guarantees hold unconditionally.
 */
export async function analyzeTranscript(input: {
  transcript: TranscriptSegment[];
  participants: string[];
}): Promise<AnalyzeOutput> {
  const provider = env.llm.provider;

  if (provider === 'heuristic' || !hasCredentials(provider)) {
    if (provider !== 'heuristic') {
      logger.warn({ provider }, 'LLM credentials missing — using heuristic grounded analyzer');
    }
    const { analysis } = groundAnalysis(heuristicAnalyze(input), input.transcript, input.participants);
    return { analysis, provider: 'heuristic', model: null };
  }

  const model = resolveModel(provider);
  try {
    const prompt = buildAnalysisPrompt(input);
    const raw = await callProvider(provider, prompt, model);
    const parsed = parseModelJson(raw);
    const { analysis, report } = groundAnalysis(parsed, input.transcript, input.participants);
    logger.info({ provider, model, ...report }, 'LLM analysis grounded');
    return { analysis, provider, model };
  } catch (err) {
    logger.error({ err, provider, model }, 'LLM analysis failed — falling back to heuristic');
    const { analysis } = groundAnalysis(heuristicAnalyze(input), input.transcript, input.participants);
    return { analysis, provider: `heuristic (fallback from ${provider})`, model: null };
  }
}

/**
 * Parse a model completion into an AnalysisResult skeleton. Tolerant of markdown
 * fences and leading/trailing prose: extracts the outermost JSON object.
 */
function parseModelJson(raw: string): AnalysisResult {
  const empty: AnalysisResult = { summary: [], actionItems: [], decisions: [], followUps: [] };
  if (!raw || typeof raw !== 'string') return empty;

  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) text = fence[1].trim();

  let obj: any;
  try {
    obj = JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start === -1 || end <= start) return empty;
    try {
      obj = JSON.parse(text.slice(start, end + 1));
    } catch {
      return empty;
    }
  }

  return {
    summary: Array.isArray(obj?.summary) ? obj.summary : [],
    actionItems: Array.isArray(obj?.actionItems) ? obj.actionItems : [],
    decisions: Array.isArray(obj?.decisions) ? obj.decisions : [],
    followUps: Array.isArray(obj?.followUps) ? obj.followUps : [],
  };
}
