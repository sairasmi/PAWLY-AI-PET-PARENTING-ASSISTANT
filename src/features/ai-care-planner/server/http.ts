/**
 * Shared helpers for the AI Care Planner server routes. Runs on the server
 * only (Vercel function / Vite dev middleware) — never imported by the app.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ERROR_MESSAGES, PLAN_LIMITS, type PlannerErrorCode } from '../contract.js';

export interface ServerEnv {
  [key: string]: string | undefined;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  OPENAI_MAX_OUTPUT_TOKENS?: string;
  OPENAI_TIMEOUT_MS?: string;
}

const STATUS: Record<PlannerErrorCode, number> = {
  invalid_body: 400,
  payload_too_large: 413,
  unauthorized: 401,
  pet_not_found: 403,
  rate_limited: 429,
  request_in_progress: 409,
  ai_not_configured: 503,
  ai_quota_exceeded: 503,
  upstream_rate_limited: 503,
  upstream_timeout: 504,
  upstream_unavailable: 502,
  output_truncated: 502,
  invalid_model_output: 502,
  save_failed: 500,
  internal_error: 500,
};

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

/** A planner error with a safe, user-facing message. */
export function fail(code: PlannerErrorCode, message?: string): Response {
  return json({ error: { code, message: message ?? ERROR_MESSAGES[code] } }, STATUS[code]);
}

/** Server log line: codes and timings only — no prompts, keys or pet data. */
export function logEvent(route: string, fields: Record<string, unknown>): void {
  console.info(JSON.stringify({ scope: 'ai-care-planner', route, ...fields }));
}

export class RouteError extends Error {
  constructor(public code: PlannerErrorCode, public detail?: string) {
    super(code);
  }
}

/** Reads the JSON body with a hard size cap. */
export async function readJsonBody(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > PLAN_LIMITS.maxBodyBytes) throw new RouteError('payload_too_large');
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > PLAN_LIMITS.maxBodyBytes) {
    throw new RouteError('payload_too_large');
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new RouteError('invalid_body');
  }
}

export interface AuthedContext {
  userId: string;
  /** Supabase client acting as the caller — every query is subject to RLS. */
  db: SupabaseClient;
}

/**
 * Verifies the caller's Supabase JWT with Supabase Auth and returns a client
 * that carries it. No service-role key is used anywhere: ownership is
 * enforced by RLS plus the explicit pet checks in each route.
 */
export async function authenticate(request: Request, env: ServerEnv): Promise<AuthedContext> {
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const anonKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new RouteError('internal_error', 'supabase env missing');

  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) throw new RouteError('unauthorized');
  const jwt = match[1].trim();

  const db = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  });
  const { data, error } = await db.auth.getUser(jwt);
  if (error || !data.user) throw new RouteError('unauthorized');
  return { userId: data.user.id, db };
}

/** Confirms the pet exists, is not archived and belongs to the caller. */
export async function assertPetOwned(ctx: AuthedContext, petId: string): Promise<void> {
  const { data, error } = await ctx.db
    .from('pets')
    .select('id, user_id')
    .eq('id', petId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw new RouteError('internal_error', `pet lookup ${error.code}`);
  // RLS already hides other users' pets; the explicit check is defence in depth.
  if (!data || data.user_id !== ctx.userId) throw new RouteError('pet_not_found');
}

export function errorResponse(route: string, cause: unknown, started: number): Response {
  if (cause instanceof RouteError) {
    logEvent(route, { outcome: 'error', code: cause.code, detail: cause.detail, ms: Date.now() - started });
    return fail(cause.code);
  }
  logEvent(route, {
    outcome: 'error',
    code: 'internal_error',
    detail: cause instanceof Error ? cause.name : 'unknown',
    ms: Date.now() - started,
  });
  return fail('internal_error');
}
