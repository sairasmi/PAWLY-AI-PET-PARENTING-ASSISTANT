import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { localToday } from '@/lib/date/calendar';
import {
  createGroomingActivity,
  deleteGroomingActivity,
  fetchGroomingActivities,
  fetchGroomingActivity,
  updateGroomingActivity,
} from './service';
import { evaluateGrooming, summarizeGrooming } from './status';
import type { GroomingActivity, GroomingInput } from './types';

export const GROOMING_QUERY_KEYS = {
  all: ['grooming'] as const,
  list: ['grooming', 'activities'] as const,
  detail: (id: string) => ['grooming', 'activity', id] as const,
};

export function useGroomingActivities() {
  return useQuery({ queryKey: GROOMING_QUERY_KEYS.list, queryFn: fetchGroomingActivities });
}

export function useGroomingActivity(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: GROOMING_QUERY_KEYS.detail(id),
    queryFn: () => fetchGroomingActivity(id),
    enabled: id.length > 0,
    initialData: () =>
      queryClient.getQueryData<GroomingActivity[]>(GROOMING_QUERY_KEYS.list)?.find((record) => record.id === id),
  });
}

/** Evaluated sessions (optionally for one pet) plus a summary. */
export function useGrooming(petId?: string) {
  const query = useGroomingActivities();
  const today = localToday();
  const result = useMemo(() => {
    const evaluated = evaluateGrooming(query.data ?? [], today).filter(
      (item) => !petId || item.record.pet_id === petId,
    );
    return { evaluated, summary: summarizeGrooming(evaluated) };
  }, [query.data, petId, today]);
  return { ...query, ...result };
}

function useInvalidateGrooming() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: GROOMING_QUERY_KEYS.all });
}

export function useSaveGrooming() {
  const invalidate = useInvalidateGrooming();
  return useMutation({
    mutationFn: ({ id, petId, input }: { id?: string; petId: string; input: GroomingInput }) =>
      id ? updateGroomingActivity(id, input) : createGroomingActivity(petId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteGrooming() {
  const invalidate = useInvalidateGrooming();
  return useMutation({ mutationFn: deleteGroomingActivity, onSuccess: invalidate });
}
