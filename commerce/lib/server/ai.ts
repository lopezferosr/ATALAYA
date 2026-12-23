import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';
import { getPreferences, getSecret } from './settings';

/**
 * Capa de IA (Claude API). Todas las llamadas:
 *  - usan salidas estructuradas validadas con Zod (no se parsea texto a mano),
 *  - activan el respaldo automático del servidor si el modelo rechaza una petición (fallbacks: "default").
 */

const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

export class AiNotConfiguredError extends Error {
  constructor() {
    super('No hay clave de la API de Claude configurada. Añádela en Integraciones o usa el modo plantilla.');
  }
}

export async function aiAvailable(): Promise<boolean> {
  return !!(await getSecret('anthropicApiKey'));
}

async function client() {
  const apiKey = await getSecret('anthropicApiKey');
  if (!apiKey) throw new AiNotConfiguredError();
  return new Anthropic({ apiKey, maxRetries: 2, timeout: 5 * 60 * 1000 });
}

export interface StructuredOptions {
  effort?: 'low' | 'medium' | 'high';
  maxTokens?: number;
}

/** Llamada con salida JSON validada contra un esquema Zod. */
export async function generateStructured<S extends z.ZodType>(
  schema: S,
  system: string,
  prompt: string,
  opts: StructuredOptions = {},
): Promise<z.infer<S>> {
  const anthropic = await client();
  const prefs = await getPreferences();
  const response = await anthropic.beta.messages.parse({
    model: prefs.aiModel,
    max_tokens: opts.maxTokens ?? 16000,
    betas: [FALLBACK_BETA],
    fallbacks: 'default',
    system,
    messages: [{ role: 'user', content: prompt }],
    output_config: { effort: opts.effort ?? 'medium', format: betaZodOutputFormat(schema) },
  });
  if (response.stop_reason === 'refusal') throw new Error('El modelo no pudo completar esta petición. Revisa los datos del producto.');
  if (response.stop_reason === 'max_tokens') throw new Error('La respuesta de la IA se cortó por longitud. Vuelve a intentarlo.');
  if (!response.parsed_output) throw new Error('La IA devolvió una respuesta con formato no válido.');
  return response.parsed_output as z.infer<S>;
}

export interface WebResearchResult {
  notes: string;
  sources: { title: string; url: string }[];
}

/**
 * Investigación con búsqueda web real (herramienta web_search de Claude).
 * Devuelve notas en texto y las fuentes consultadas para mostrarlas en la plataforma.
 */
export async function webResearch(system: string, prompt: string, maxSearches = 6): Promise<WebResearchResult> {
  const anthropic = await client();
  const prefs = await getPreferences();
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: prompt }];
  const sources = new Map<string, string>();
  let notes = '';
  for (let turn = 0; turn < 4; turn++) {
    const response = await anthropic.beta.messages.create({
      model: prefs.aiModel,
      max_tokens: 16000,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      system,
      messages,
      output_config: { effort: 'medium' },
      tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: maxSearches }],
    });
    for (const block of response.content) {
      if (block.type === 'text') notes += block.text;
      if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
        for (const r of block.content) if (r.type === 'web_search_result') sources.set(r.url, r.title);
      }
    }
    if (response.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: response.content });
      continue;
    }
    if (response.stop_reason === 'refusal') throw new Error('El modelo no pudo completar la investigación.');
    break;
  }
  return { notes: notes.trim(), sources: [...sources].map(([url, title]) => ({ url, title })).slice(0, 15) };
}

/** Texto libre corto (p. ej. respuestas de atención al cliente). */
export async function generateText(system: string, prompt: string, effort: 'low' | 'medium' = 'low'): Promise<string> {
  const anthropic = await client();
  const prefs = await getPreferences();
  const response = await anthropic.beta.messages.create({
    model: prefs.aiModel,
    max_tokens: 4000,
    betas: [FALLBACK_BETA],
    fallbacks: 'default',
    system,
    messages: [{ role: 'user', content: prompt }],
    output_config: { effort },
  });
  if (response.stop_reason === 'refusal') throw new Error('El modelo no pudo completar esta petición.');
  return response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
}
