/**
 * Vercel Function: POST /api/generate-care-plan
 * Server-side only. Reads OPENAI_API_KEY from the Vercel environment.
 */
import { handleGenerateCarePlan } from '../src/features/ai-care-planner/server/generateCarePlan.js';

export function POST(request: Request): Promise<Response> {
  return handleGenerateCarePlan(request, process.env);
}
