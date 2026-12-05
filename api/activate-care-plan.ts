/**
 * Vercel Function: POST /api/activate-care-plan
 * Saves an approved plan into care_tasks as the signed-in user.
 */
import { handleActivateCarePlan } from '../src/features/ai-care-planner/server/activateCarePlan.js';

export function POST(request: Request): Promise<Response> {
  return handleActivateCarePlan(request, process.env);
}
