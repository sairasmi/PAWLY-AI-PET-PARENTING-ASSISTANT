import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createAppointment,
  deleteAppointment,
  fetchAppointment,
  fetchAppointments,
  setAppointmentStatus,
  updateAppointment,
} from './service';
import { evaluateAppointments } from './status';
import type { Appointment, AppointmentInput, AppointmentStoredStatus } from './types';

export const APPOINTMENT_QUERY_KEYS = {
  all: ['appointments'] as const,
  list: ['appointments', 'list'] as const,
  detail: (id: string) => ['appointments', 'detail', id] as const,
};

/** Re-evaluated every minute so "today" / "needs update" flip without a reload. */
const REFRESH_MS = 60_000;

export function useAppointmentList() {
  return useQuery({ queryKey: APPOINTMENT_QUERY_KEYS.list, queryFn: fetchAppointments, refetchInterval: REFRESH_MS });
}

export function useAppointment(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: APPOINTMENT_QUERY_KEYS.detail(id),
    queryFn: () => fetchAppointment(id),
    enabled: id.length > 0,
    initialData: () =>
      queryClient.getQueryData<Appointment[]>(APPOINTMENT_QUERY_KEYS.list)?.find((record) => record.id === id),
  });
}

/** All appointments with derived statuses. */
export function useAppointments() {
  const query = useAppointmentList();
  // dataUpdatedAt changes on every refetch, so statuses track the clock.
  const { data, dataUpdatedAt } = query;
  const evaluated = useMemo(
    () => evaluateAppointments(data ?? [], new Date(Math.max(dataUpdatedAt, Date.now()))),
    [data, dataUpdatedAt],
  );
  return { ...query, evaluated };
}

function useInvalidateAppointments() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: APPOINTMENT_QUERY_KEYS.all });
}

export function useSaveAppointment() {
  const invalidate = useInvalidateAppointments();
  return useMutation({
    mutationFn: ({ id, petId, input }: { id?: string; petId: string; input: AppointmentInput }) =>
      id ? updateAppointment(id, input) : createAppointment(petId, input),
    onSuccess: invalidate,
  });
}

export function useSetAppointmentStatus() {
  const invalidate = useInvalidateAppointments();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: AppointmentStoredStatus }) => setAppointmentStatus(id, status),
    onSuccess: invalidate,
  });
}

export function useDeleteAppointment() {
  const invalidate = useInvalidateAppointments();
  return useMutation({ mutationFn: deleteAppointment, onSuccess: invalidate });
}
