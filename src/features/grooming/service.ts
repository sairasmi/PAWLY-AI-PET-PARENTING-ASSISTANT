import { supabase } from '@/lib/supabase';
import type { GroomingActivity, GroomingInput } from './types';

/**
 * Grooming sessions visible to the signed-in owner. RLS limits rows to the
 * owner's active pets; user_id is never sent from the client.
 */
export async function fetchGroomingActivities(): Promise<GroomingActivity[]> {
  const { data, error } = await supabase
    .from('grooming_activities')
    .select('*')
    .order('next_due_date', { ascending: true });
  if (error) throw error;
  return (data ?? []) as GroomingActivity[];
}

export async function fetchGroomingActivity(id: string): Promise<GroomingActivity | null> {
  const { data, error } = await supabase.from('grooming_activities').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as GroomingActivity | null) ?? null;
}

export async function createGroomingActivity(petId: string, input: GroomingInput): Promise<GroomingActivity> {
  const { data, error } = await supabase
    .from('grooming_activities')
    .insert({ pet_id: petId, ...input })
    .select()
    .single();
  if (error) throw error;
  return data as GroomingActivity;
}

export async function updateGroomingActivity(id: string, input: GroomingInput): Promise<GroomingActivity> {
  const { data, error } = await supabase
    .from('grooming_activities')
    .update(input)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as GroomingActivity;
}

/** Hard delete — only pets soft-delete (DECISIONS_LOG #6). */
export async function deleteGroomingActivity(id: string): Promise<void> {
  const { error } = await supabase.from('grooming_activities').delete().eq('id', id);
  if (error) throw error;
}
