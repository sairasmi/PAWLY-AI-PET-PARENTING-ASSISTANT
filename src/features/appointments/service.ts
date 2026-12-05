import { supabase } from '@/lib/supabase';
import type { Appointment, AppointmentInput, AppointmentStoredStatus } from './types';

/**
 * Appointments visible to the signed-in owner. RLS limits rows to the
 * owner's active pets; user_id is never sent from the client.
 */
export async function fetchAppointments(): Promise<Appointment[]> {
  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .order('scheduled_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Appointment[];
}

export async function fetchAppointment(id: string): Promise<Appointment | null> {
  const { data, error } = await supabase.from('appointments').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as Appointment | null) ?? null;
}

export async function createAppointment(petId: string, input: AppointmentInput): Promise<Appointment> {
  const { data, error } = await supabase
    .from('appointments')
    .insert({ pet_id: petId, ...input })
    .select()
    .single();
  if (error) throw error;
  return data as Appointment;
}

export async function updateAppointment(id: string, input: Partial<AppointmentInput>): Promise<Appointment> {
  const { data, error } = await supabase.from('appointments').update(input).eq('id', id).select().single();
  if (error) throw error;
  return data as Appointment;
}

export function setAppointmentStatus(id: string, status: AppointmentStoredStatus): Promise<Appointment> {
  return updateAppointment(id, { status });
}

/** Hard delete — only pets soft-delete (DECISIONS_LOG #6). */
export async function deleteAppointment(id: string): Promise<void> {
  const { error } = await supabase.from('appointments').delete().eq('id', id);
  if (error) throw error;
}
