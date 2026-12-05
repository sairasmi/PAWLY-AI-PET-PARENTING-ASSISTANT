import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePets } from '@/features/pets/hooks';
import {
  attachDocument,
  createVaccination,
  deleteVaccination,
  fetchVaccination,
  fetchVaccinations,
  removeDocument,
  updateVaccination,
} from './service';
import { evaluateAll, localToday, summarize } from './status';
import type { Vaccination, VaccinationInput } from './types';

export const HEALTH_QUERY_KEYS = {
  all: ['health'] as const,
  vaccinations: ['health', 'vaccinations'] as const,
  vaccination: (id: string) => ['health', 'vaccination', id] as const,
};

export function useVaccinations() {
  return useQuery({ queryKey: HEALTH_QUERY_KEYS.vaccinations, queryFn: fetchVaccinations });
}

export function useVaccination(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: HEALTH_QUERY_KEYS.vaccination(id),
    queryFn: () => fetchVaccination(id),
    enabled: id.length > 0,
    // Seed from the list query when it is already cached.
    initialData: () =>
      queryClient
        .getQueryData<Vaccination[]>(HEALTH_QUERY_KEYS.vaccinations)
        ?.find((record) => record.id === id),
  });
}

/** Records for one pet, each with its derived status, plus the summary. */
export function usePetHealth(petId: string | undefined) {
  const query = useVaccinations();
  const today = localToday();
  const result = useMemo(() => {
    const all = query.data ?? [];
    const evaluated = evaluateAll(all, today).filter((item) => !petId || item.record.pet_id === petId);
    return { evaluated, summary: summarize(evaluated) };
  }, [query.data, petId, today]);
  return { ...query, ...result };
}

/** Summary across every active pet, for the dashboard. */
export function useHealthOverview() {
  const vaccinations = useVaccinations();
  const pets = usePets();
  const today = localToday();
  const result = useMemo(() => {
    const evaluated = evaluateAll(vaccinations.data ?? [], today);
    return { evaluated, summary: summarize(evaluated) };
  }, [vaccinations.data, today]);
  return {
    ...result,
    pets: pets.data ?? [],
    isPending: vaccinations.isPending || pets.isPending,
    isError: vaccinations.isError || pets.isError,
    refetch: () => {
      void vaccinations.refetch();
      void pets.refetch();
    },
  };
}

function useInvalidateHealth() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: HEALTH_QUERY_KEYS.all });
}

export function useSaveVaccination() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: ({ id, petId, input }: { id?: string; petId: string; input: VaccinationInput }) =>
      id ? updateVaccination(id, input) : createVaccination(petId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteVaccination() {
  const invalidate = useInvalidateHealth();
  return useMutation({ mutationFn: deleteVaccination, onSuccess: invalidate });
}

export function useAttachDocument() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: ({ record, file }: { record: Vaccination; file: File }) => attachDocument(record, file),
    onSettled: invalidate,
  });
}

export function useRemoveDocument() {
  const invalidate = useInvalidateHealth();
  return useMutation({ mutationFn: removeDocument, onSettled: invalidate });
}
