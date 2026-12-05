import type { Pet } from '@/features/pets/types';

export type CareTaskCategory = 'feeding' | 'walking' | 'grooming' | 'health' | 'custom';
export type TaskSource = 'manual' | 'ai';
export type WalkIntensity = 'low' | 'moderate' | 'high';

export interface FeedingSchedule {
  id: string;
  user_id: string;
  pet_id: string;
  food_name: string;
  portion: string | null;
  time_of_day: string;
  days_of_week: number[];
  created_at: string;
  updated_at: string;
}

export interface WalkingSchedule {
  id: string;
  user_id: string;
  pet_id: string;
  time_of_day: string;
  duration_minutes: number;
  intensity: WalkIntensity;
  days_of_week: number[];
  created_at: string;
  updated_at: string;
}

export interface CareTask {
  id: string;
  user_id: string;
  pet_id: string;
  title: string;
  category: CareTaskCategory;
  time_of_day: string | null;
  days_of_week: number[];
  source: TaskSource;
  active: boolean;
  sort_order: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskCompletion {
  id: string;
  user_id: string;
  care_task_id: string;
  due_date: string;
  completed_at: string;
  created_at: string;
  updated_at: string;
}

export interface FeedingScheduleInput {
  petId: string;
  foodName: string;
  portion: string | null;
  timeOfDay: string;
  daysOfWeek: number[];
}

export interface WalkingScheduleInput {
  petId: string;
  timeOfDay: string;
  durationMinutes: number;
  intensity: WalkIntensity;
  daysOfWeek: number[];
}

export interface CareTaskInput {
  petId: string;
  title: string;
  notes: string | null;
  timeOfDay: string | null;
  daysOfWeek: number[];
  /** Keep the AI Care Planner marker when editing an AI task. */
  aiTagged?: boolean;
}

export const CATEGORY_LABELS: Record<CareTaskCategory, string> = {
  feeding: 'Feeding',
  walking: 'Walking',
  grooming: 'Grooming',
  health: 'Health',
  custom: 'Custom',
};

export const INTENSITY_LABELS: Record<WalkIntensity, string> = {
  low: 'Low',
  moderate: 'Moderate',
  high: 'High',
};

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export function formatDaysLabel(days: number[]): string {
  if (days.length === 7) return 'Every day';
  const sorted = [...days].sort((a, b) => a - b);
  return sorted.map((day) => WEEKDAY_LABELS[day - 1]).join(', ');
}

/** The checklist "period" a time of day falls into. */
export type DayBucket = 'morning' | 'afternoon' | 'evening' | 'anytime';

export function bucketForTime(timeOfDay: string | null): DayBucket {
  if (!timeOfDay) return 'anytime';
  const hour = Number(timeOfDay.slice(0, 2));
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

export const BUCKET_ORDER: DayBucket[] = ['morning', 'afternoon', 'evening', 'anytime'];

export const BUCKET_LABELS: Record<DayBucket, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  anytime: 'Anytime',
};

/** A completable item on a day's checklist, derived from care_tasks. */
export interface ChecklistOccurrence {
  key: string;
  taskId: string | null;
  title: string;
  detail: string | null;
  category: CareTaskCategory;
  timeOfDay: string | null;
  petId: string;
  petName: string;
  petSpecies: Pet['species'];
  petPhotoPath: string | null;
  completed: boolean;
  completedAt: string | null;
  /** True when the item is managed by a feeding/walking schedule. */
  scheduleManaged: boolean;
  /** True when the task was approved from the AI Care Planner. */
  aiSuggested: boolean;
}
