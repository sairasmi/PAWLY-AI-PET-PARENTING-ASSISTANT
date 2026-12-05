import { supabase } from '@/lib/supabase';
import {
  ERROR_MESSAGES,
  activateResponseSchema,
  carePlanSchema,
  type ActivateRequest,
  type ActivateResponse,
  type CarePlan,
  type GenerateRequest,
  type PlannerErrorCode,
} from './contract';

export class PlannerError extends Error {
  constructor(public code: PlannerErrorCode, message: string) {
    super(message);
  }
}

const CLIENT_TIMEOUT_MS = 45_000;

async function postPlanner(path: string, body: unknown): Promise<unknown> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new PlannerError('unauthorized', ERROR_MESSAGES.unauthorized);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (cause) {
    if (cause instanceof Error && cause.name === 'AbortError') {
      throw new PlannerError('upstream_timeout', ERROR_MESSAGES.upstream_timeout);
    }
    throw new PlannerError('upstream_unavailable', 'Network problem — check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    /* non-JSON (e.g. platform error page) */
  }
  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string } } | null)?.error;
    const code = (error?.code && error.code in ERROR_MESSAGES ? error.code : 'internal_error') as PlannerErrorCode;
    throw new PlannerError(code, error?.message || ERROR_MESSAGES[code]);
  }
  return payload;
}

/** Calls the server to generate a plan. Never returns a fabricated plan. */
export async function generateCarePlan(request: GenerateRequest): Promise<CarePlan> {
  const payload = await postPlanner('/api/generate-care-plan', request);
  // Defence in depth: re-validate the server's answer before rendering it.
  const parsed = carePlanSchema.safeParse(payload);
  if (!parsed.success) throw new PlannerError('invalid_model_output', ERROR_MESSAGES.invalid_model_output);
  return parsed.data;
}

export async function activateCarePlan(request: ActivateRequest): Promise<ActivateResponse> {
  const payload = await postPlanner('/api/activate-care-plan', request);
  const parsed = activateResponseSchema.safeParse(payload);
  if (!parsed.success) throw new PlannerError('save_failed', ERROR_MESSAGES.save_failed);
  return parsed.data;
}
